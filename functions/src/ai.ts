import { FieldValue } from 'firebase-admin/firestore';
import { defineSecret, defineString } from 'firebase-functions/params';
import * as logger from 'firebase-functions/logger';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

import {
  AI_ASPECTS,
  AI_OPS,
  IMAGE_TYPES,
  MAX_IMAGE_CHARS,
  MAX_PROMPT_CHARS,
  buildPrompt,
  imageFromResponse,
  monthKey,
  monthlyLimit,
  refund,
  reserve,
  usageFor,
  type AiOp,
  type Usage,
} from './aiRules.js';
import { ENTITLEMENTS, db } from './config.js';

/** Google AI (Gemini) API key, stored in Cloud Secret Manager. */
const GEMINI_API_KEY = defineSecret('GEMINI_API_KEY');
/** Image model used for every AI edit. Change it at deploy time without touching code. */
const AI_MODEL = defineString('AI_MODEL', { default: 'gemini-nano-banana-3' });

const USAGE = 'aiUsage';
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';

const usageRef = (uid: string) => db.collection(USAGE).doc(uid);

/** Pro access and this month's allowance for a signed-in user. */
export async function allowanceFor(uid: string): Promise<{ limit: number; used: number }> {
  const ent = await db.collection(ENTITLEMENTS).doc(uid).get();
  if (ent.get('pro') !== true) throw new HttpsError('permission-denied', 'AI tools are part of EZMorph Pro.');
  const limit = monthlyLimit(ent.get('plan') as string | null, ent.get('status') as string | null);
  const stored = (await usageRef(uid).get()).data() as Partial<Usage> | undefined;
  return { limit, used: usageFor(stored, monthKey(new Date())).used };
}

/** Takes one edit from this month's allowance inside a transaction, so two requests can't share the last one. */
export async function takeOne(uid: string, limit: number, month: string): Promise<number> {
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(usageRef(uid));
    const r = reserve(snap.data() as Partial<Usage> | undefined, month, limit);
    if (!r.ok) {
      throw new HttpsError('resource-exhausted', `You’ve used all ${limit} AI edits for this month. They reset on the 1st.`);
    }
    tx.set(usageRef(uid), { ...r.usage, updatedAt: FieldValue.serverTimestamp() });
    return r.usage.used;
  });
}

export async function giveBack(uid: string, month: string): Promise<void> {
  await db
    .runTransaction(async (tx) => {
      const snap = await tx.get(usageRef(uid));
      tx.set(usageRef(uid), { ...refund(snap.data() as Partial<Usage> | undefined, month), updatedAt: FieldValue.serverTimestamp() });
    })
    .catch((err) => logger.error('Could not refund an AI edit', { uid, err: String(err) }));
}

/** This month's AI usage, for the Settings screen and the AI tab. */
export const getAiUsage = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in again to continue.');
  const ent = await db.collection(ENTITLEMENTS).doc(uid).get();
  const limit = monthlyLimit(ent.get('plan') as string | null, ent.get('status') as string | null);
  const stored = (await usageRef(uid).get()).data() as Partial<Usage> | undefined;
  return { used: usageFor(stored, monthKey(new Date())).used, limit };
});

type Request = { op?: unknown; image?: unknown; mimeType?: unknown; aspect?: unknown; prompt?: unknown };

/**
 * Runs one AI edit (AI Expand, background removal, background swap or object removal) on a photo
 * and returns the new picture. The photo is sent to Google's Gemini API for
 * this edit only; nothing is kept here after the answer goes back. A failed
 * edit doesn't count against the monthly allowance.
 */
export const aiEdit = onCall(
  { secrets: [GEMINI_API_KEY], timeoutSeconds: 120, memory: '512MiB' },
  async (request) => {
    const uid = request.auth?.uid;
    if (!uid) throw new HttpsError('unauthenticated', 'Sign in again to continue.');

    const { op, image, mimeType, aspect, prompt } = (request.data ?? {}) as Request;
    if (!AI_OPS.includes(op as AiOp)) throw new HttpsError('invalid-argument', 'Unknown AI tool.');
    if (typeof image !== 'string' || !image || image.length > MAX_IMAGE_CHARS)
      throw new HttpsError('invalid-argument', 'The photo is missing or too large.');
    if (!(IMAGE_TYPES as readonly unknown[]).includes(mimeType))
      throw new HttpsError('invalid-argument', 'Use a JPG, PNG or WebP photo.');
    if (!(AI_ASPECTS as readonly unknown[]).includes(aspect))
      throw new HttpsError('invalid-argument', 'Unsupported picture shape.');
    const text = typeof prompt === 'string' ? prompt.trim().slice(0, MAX_PROMPT_CHARS) : '';
    if (op !== 'expand' && !text) throw new HttpsError('invalid-argument', 'Describe what you want first.');

    const { limit } = await allowanceFor(uid);
    const month = monthKey(new Date());
    const used = await takeOne(uid, limit, month);

    try {
      const res = await fetch(GEMINI_URL, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-goog-api-key': GEMINI_API_KEY.value(),
          'api-revision': '2026-05-20',
        },
        body: JSON.stringify({
          model: AI_MODEL.value(),
          input: [
            { type: 'text', text: buildPrompt(op as AiOp, text) },
            { type: 'image', mime_type: mimeType, data: image },
          ],
          response_format: { type: 'image', mime_type: 'image/jpeg', aspect_ratio: aspect },
        }),
        signal: AbortSignal.timeout(100_000),
      });
      if (!res.ok) {
        logger.error('Gemini request failed', { uid, op, status: res.status, body: (await res.text()).slice(0, 500) });
        throw new Error(`Gemini ${res.status}`);
      }
      const out = imageFromResponse(await res.json());
      if (!out) {
        logger.warn('Gemini returned no image', { uid, op });
        throw new HttpsError('failed-precondition', 'The AI couldn’t make that edit. Try a different request. You weren’t charged an edit.');
      }
      logger.info('AI edit done', { uid, op, used, limit });
      return { image: out.data, mimeType: out.mime, used, limit };
    } catch (err) {
      await giveBack(uid, month);
      if (err instanceof HttpsError) throw err;
      throw new HttpsError('unavailable', 'AI is busy right now. Please try again in a moment. You weren’t charged an edit.');
    }
  },
);
