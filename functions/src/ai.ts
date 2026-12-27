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
  geminiFailure,
  imageFromResponse,
  monthKey,
  refusalMessage,
  settleEdit,
  takeEdit,
  usageFor,
  type AiOp,
  type UsageDoc,
} from './aiRules.js';
import { ENTITLEMENTS, db } from './config.js';
import { limitsFor, type PlanLimits } from './plans.js';

/** Google AI (Gemini) API key, stored in Cloud Secret Manager. */
const GEMINI_API_KEY = defineSecret('GEMINI_API_KEY');
/** Image model used for every AI edit. Change it at deploy time without touching code. */
const AI_MODEL = defineString('AI_MODEL', { default: 'gemini-nano-banana-3' });

const USAGE = 'aiUsage';
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';

const usageRef = (uid: string) => db.collection(USAGE).doc(uid);

/**
 * A paid plan's limits for a signed-in user, and this month's use. Free accounts have no AI edits: they
 * get a "needs a paid plan" answer, which the app turns into the upgrade screen.
 */
export async function allowanceFor(uid: string): Promise<{ limits: PlanLimits; used: number }> {
  const ent = await db.collection(ENTITLEMENTS).doc(uid).get();
  if (ent.get('pro') !== true) {
    throw new HttpsError('permission-denied', 'AI tools need a paid EZMorph plan (Pro, Ultimate or Max).');
  }
  const stored = (await usageRef(uid).get()).data() as UsageDoc | undefined;
  return { limits: limitsFor(ent.get('plan') as string | null), used: usageFor(stored, monthKey(new Date())).used };
}

/**
 * Starts one AI edit inside a transaction: takes a place among the edits running at once and one edit from this
 * month's allowance, so two requests can't share the last one. Pair every call with `finishEdit`.
 */
export async function takeOne(uid: string, limits: PlanLimits, month: string): Promise<{ used: number; slot: number }> {
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(usageRef(uid));
    const r = takeEdit(snap.data() as UsageDoc | undefined, month, Date.now(), limits);
    if (!r.ok) throw new HttpsError('resource-exhausted', refusalMessage(r.reason, limits));
    tx.set(usageRef(uid), { ...r.usage, running: r.running, updatedAt: FieldValue.serverTimestamp() });
    return { used: r.usage.used, slot: r.slot };
  });
}

/** Ends an edit started with `takeOne`: frees its place, and gives the edit back when it failed. */
export async function finishEdit(uid: string, month: string, slot: number, failed: boolean): Promise<void> {
  await db
    .runTransaction(async (tx) => {
      const snap = await tx.get(usageRef(uid));
      const r = settleEdit(snap.data() as UsageDoc | undefined, month, Date.now(), slot, failed);
      tx.set(usageRef(uid), { ...r.usage, running: r.running, updatedAt: FieldValue.serverTimestamp() });
    })
    .catch((err) => logger.error('Could not finish an AI edit', { uid, failed, err: String(err) }));
}

/** This month's AI usage and the plan's limits, for the Settings screen and the AI tab. Free accounts see a limit of 0. */
export const getAiUsage = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in again to continue.');
  const ent = await db.collection(ENTITLEMENTS).doc(uid).get();
  const stored = (await usageRef(uid).get()).data() as UsageDoc | undefined;
  const used = usageFor(stored, monthKey(new Date())).used;
  if (ent.get('pro') !== true) return { used, limit: 0, concurrent: 0 };
  const limits = limitsFor(ent.get('plan') as string | null);
  return { used, limit: limits.aiEditsPerMonth, concurrent: limits.concurrentEdits };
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

    const { limits } = await allowanceFor(uid);
    const month = monthKey(new Date());
    const { used, slot } = await takeOne(uid, limits, month);
    const limit = limits.aiEditsPerMonth;
    let failed = true;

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
        const body = await res.text();
        const { cause, retry, message } = geminiFailure(res.status, body);
        logger.error(`Gemini request failed (${cause})`, { uid, op, cause, status: res.status, model: AI_MODEL.value(), body: body.slice(0, 500) });
        throw new HttpsError(retry ? 'unavailable' : 'failed-precondition', message);
      }
      const out = imageFromResponse(await res.json());
      if (!out) {
        logger.warn('Gemini returned no image', { uid, op });
        throw new HttpsError('failed-precondition', 'The AI couldn’t make that edit. Try a different request. You weren’t charged an edit.');
      }
      logger.info('AI edit done', { uid, op, used, limit });
      failed = false;
      return { image: out.data, mimeType: out.mime, used, limit };
    } catch (err) {
      if (err instanceof HttpsError) throw err;
      // A timeout, a dropped connection or an answer that isn't JSON.
      logger.error('Gemini request did not finish', { uid, op, model: AI_MODEL.value(), err: String(err) });
      throw new HttpsError('unavailable', 'AI is busy right now. Please try again in a moment. You weren’t charged an edit.');
    } finally {
      await finishEdit(uid, month, slot, failed);
    }
  },
);
