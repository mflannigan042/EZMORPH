import { applicationDefault } from 'firebase-admin/app';
import { FieldValue } from 'firebase-admin/firestore';
import { defineInt, defineString } from 'firebase-functions/params';
import * as logger from 'firebase-functions/logger';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

import {
  AI_ASPECTS,
  AI_OPS,
  IMAGE_TYPES,
  MAX_IMAGE_CHARS,
  MAX_PROMPT_CHARS,
  buildEditBody,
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
import { appCheckVerdict, dayKey, giveBackDaily, mayUseAi, parseUsers, reachesWarning, takeDaily } from './aiGuard.js';
import {
  BLOCKED_REQUEST,
  BLOCKED_RESULT,
  CHECK_FAILED,
  MAX_BLOCKED_PER_DAY,
  PAUSED,
  blockedToday,
  buildCheckBody,
  guardedEdit,
  readVerdict,
  screenRequest,
  type BlockedDoc,
  type Picture,
  type Verdict,
} from './aiSafety.js';
import { ENTITLEMENTS, db } from './config.js';
import { limitsFor, type PlanLimits } from './plans.js';

/** Image model used for every AI edit. Change it at deploy time without touching code. */
const AI_MODEL = defineString('AI_MODEL', { default: 'gemini-nano-banana-3' });
/** Model that checks every AI edit for undressing and sexual content (aiSafety.ts). If it can't answer, no edit goes out. */
const SAFETY_MODEL = defineString('SAFETY_MODEL', { default: 'gemini-3.8-flash' });
/** Firebase user IDs that may use AI on a plan bought in test mode, comma-separated. Set outside git: see docs/web-payments.md. */
const AI_TEST_USERS = defineString('AI_TEST_USERS', { default: '' });
/** AI edits a day for everybody together, so a bug or abuse can't run up the Google bill. 0 turns AI off. */
const AI_DAILY_LIMIT = defineInt('AI_DAILY_LIMIT', { default: 500 });

/** App Check for the functions that cost money: "enforce" refuses requests without proof, anything else only logs them. */
const APP_CHECK = defineString('APP_CHECK', { default: 'log' });

const USAGE = 'aiUsage';
const DAILY = 'aiDaily';
/** How many of a person's AI edits were blocked today: a day and a number, never the request or the photo. */
const BLOCKED = 'aiBlocked';
/**
 * Gemini on Google Cloud (formerly Vertex AI), billed to the Firebase project like everything else. An AI Studio
 * API key would need its own prepaid balance. The image model only runs in the `global` location.
 */
const PROJECT = process.env.GCLOUD_PROJECT ?? 'ezmorph-a56a4';
const GEMINI_URL = `https://aiplatform.googleapis.com/v1beta1/projects/${PROJECT}/locations/global/interactions`;

/** An access token for the function's own service account (it needs the "Vertex AI User" role). */
export async function accessToken(): Promise<string> {
  const { access_token } = await applicationDefault().getAccessToken();
  return access_token;
}

const usageRef = (uid: string) => db.collection(USAGE).doc(uid);
const dailyRef = (day: string) => db.collection(DAILY).doc(day);
const blockedRef = (uid: string) => db.collection(BLOCKED).doc(uid);

/** Stops a request that App Check couldn't confirm comes from the real app. Call it before anything that costs money. */
export function requireRealApp(uid: string, verified: boolean): void {
  const verdict = appCheckVerdict(verified, uid, parseUsers(AI_TEST_USERS.value()), APP_CHECK.value());
  if (verdict === 'pass') return;
  logger.warn('AI request without App Check proof', { uid, refused: verdict === 'refuse' });
  if (verdict === 'refuse') {
    throw new HttpsError(
      'permission-denied',
      'We couldn’t confirm this request came from the EZMorph app. Turn off any content blocker for this page, reload it and try again. You weren’t charged an edit.',
    );
  }
}

/**
 * A paid plan's limits for a signed-in user, and this month's use. Free accounts have no AI edits: they
 * get a "needs a paid plan" answer, which the app turns into the upgrade screen. A plan bought in test mode gets none
 * either, unless the account is on the approved list.
 */
export async function allowanceFor(uid: string): Promise<{ limits: PlanLimits; used: number }> {
  const ent = await db.collection(ENTITLEMENTS).doc(uid).get();
  if (ent.get('pro') !== true) {
    throw new HttpsError('permission-denied', 'AI tools need a paid EZMorph plan (Pro or Max).');
  }
  if (!mayUseAi(ent.get('live'), uid, parseUsers(AI_TEST_USERS.value()))) {
    logger.warn('AI refused: this plan was bought in test mode', { uid, source: ent.get('source') });
    throw new HttpsError('permission-denied', 'This plan was a test purchase, so it doesn’t include AI tools.');
  }
  const stored = (await usageRef(uid).get()).data() as UsageDoc | undefined;
  return { limits: limitsFor(ent.get('plan') as string | null), used: usageFor(stored, monthKey(new Date())).used };
}

/**
 * Starts one AI edit inside a transaction: takes a place among the edits running at once and one edit from this
 * month's allowance, so two requests can't share the last one, and counts it in the day's total for everybody.
 * Pair every call with `finishEdit`.
 */
export async function takeOne(uid: string, limits: PlanLimits, month: string): Promise<{ used: number; slot: number; day: string }> {
  const day = dayKey(new Date());
  const max = AI_DAILY_LIMIT.value();
  const { total, ...taken } = await db.runTransaction(async (tx) => {
    const [snap, daily] = await tx.getAll(usageRef(uid), dailyRef(day));
    const r = takeEdit(snap.data() as UsageDoc | undefined, month, Date.now(), limits);
    if (!r.ok) throw new HttpsError('resource-exhausted', refusalMessage(r.reason, limits));
    const total = takeDaily(daily.get('used'), max);
    if (total === null) {
      logger.error('AI stopped: the daily limit for all accounts is used up', { uid, day, max });
      throw new HttpsError('resource-exhausted', 'AI tools are resting for today. Please try again tomorrow. You weren’t charged an edit.');
    }
    tx.set(dailyRef(day), { used: total, updatedAt: FieldValue.serverTimestamp() });
    tx.set(usageRef(uid), { ...r.usage, running: r.running, updatedAt: FieldValue.serverTimestamp() });
    return { used: r.usage.used, slot: r.slot, day, total };
  });
  // After the transaction, which may run more than once. The alert in docs/web-payments.md looks for these words.
  if (reachesWarning(total, max)) logger.warn('AI daily limit is 70% used', { day, total, max });
  return taken;
}

/**
 * Ends an edit started with `takeOne`: frees its place, and gives the edit back when it failed. The day's total gets it
 * back only when Google didn't do the work (`billed` false), because the total is there to limit what Google charges.
 */
export async function finishEdit(
  uid: string,
  month: string,
  taken: { slot: number; day: string },
  { failed, billed }: { failed: boolean; billed: boolean },
): Promise<void> {
  await db
    .runTransaction(async (tx) => {
      const [snap, daily] = await tx.getAll(usageRef(uid), dailyRef(taken.day));
      const r = settleEdit(snap.data() as UsageDoc | undefined, month, Date.now(), taken.slot, failed);
      tx.set(usageRef(uid), { ...r.usage, running: r.running, updatedAt: FieldValue.serverTimestamp() });
      if (!billed) tx.set(dailyRef(taken.day), { used: giveBackDaily(daily.get('used')), updatedAt: FieldValue.serverTimestamp() });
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

/** Notes a blocked edit and returns the answer for the person. The log says where it stopped, never what was typed. */
async function blockEdit(uid: string, op: AiOp, stage: 'words' | 'request' | 'result'): Promise<HttpsError> {
  logger.warn('AI edit blocked by the safety check', { uid, op, stage });
  const day = dayKey(new Date());
  await db
    .runTransaction(async (tx) => {
      const count = blockedToday((await tx.get(blockedRef(uid))).data() as BlockedDoc | undefined, day) + 1;
      tx.set(blockedRef(uid), { day, count });
    })
    .catch((err) => logger.error('Could not count a blocked AI edit', { uid, err: String(err) }));
  return new HttpsError('failed-precondition', stage === 'result' ? BLOCKED_RESULT : BLOCKED_REQUEST);
}

/** Puts one safety question about pictures to the checking model. Any trouble is "unclear", which stops the edit. */
async function askSafety(token: string, uid: string, op: AiOp, question: string, pictures: readonly Picture[]): Promise<Verdict> {
  try {
    const res = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(buildCheckBody(SAFETY_MODEL.value(), question, pictures)),
      signal: AbortSignal.timeout(20_000),
    });
    if (res.ok) return readVerdict(await res.json());
    // 404 here usually means Google retired or renamed the model: change SAFETY_MODEL.
    logger.error('AI safety check failed', { uid, op, status: res.status, model: SAFETY_MODEL.value(), body: (await res.text()).slice(0, 500) });
  } catch (err) {
    logger.error('AI safety check did not finish', { uid, op, model: SAFETY_MODEL.value(), err: String(err) });
  }
  return 'unclear';
}

type Request = { op?: unknown; image?: unknown; mimeType?: unknown; aspect?: unknown; prompt?: unknown };

/**
 * Runs one AI edit (AI Expand, background removal, background swap or object removal) on a photo
 * and returns the new picture. The photo is sent to Gemini on Google Cloud for
 * this edit only; nothing is kept here after the answer goes back. A failed
 * edit doesn't count against the monthly allowance. Every edit passes the checks
 * in aiSafety.ts, which stop anything that undresses or sexualizes a person.
 */
export const aiEdit = onCall(
  { timeoutSeconds: 120, memory: '512MiB' },
  async (request) => {
    const uid = request.auth?.uid;
    if (!uid) throw new HttpsError('unauthenticated', 'Sign in again to continue.');
    requireRealApp(uid, request.app !== undefined);

    const { op, image, mimeType, aspect, prompt } = (request.data ?? {}) as Request;
    if (!AI_OPS.includes(op as AiOp)) throw new HttpsError('invalid-argument', 'Unknown AI tool.');
    if (typeof image !== 'string' || !image || image.length > MAX_IMAGE_CHARS)
      throw new HttpsError('invalid-argument', 'The photo is missing or too large.');
    if (!(IMAGE_TYPES as readonly unknown[]).includes(mimeType))
      throw new HttpsError('invalid-argument', 'Use a JPG, PNG or WebP photo.');
    if (!(AI_ASPECTS as readonly unknown[]).includes(aspect))
      throw new HttpsError('invalid-argument', 'Unsupported picture shape.');
    const text = typeof prompt === 'string' ? prompt.trim().slice(0, MAX_PROMPT_CHARS) : '';
    if ((op === 'background' || op === 'remove') && !text) throw new HttpsError('invalid-argument', 'Describe what you want first.');

    const { limits } = await allowanceFor(uid);
    const blocked = (await blockedRef(uid).get()).data() as BlockedDoc | undefined;
    if (blockedToday(blocked, dayKey(new Date())) >= MAX_BLOCKED_PER_DAY) throw new HttpsError('failed-precondition', PAUSED);
    if (!screenRequest(op as AiOp, text)) throw await blockEdit(uid, op as AiOp, 'words');
    const month = monthKey(new Date());
    const taken = await takeOne(uid, limits, month);
    const { used } = taken;
    const limit = limits.aiEditsPerMonth;
    let failed = true;
    let billed = false;

    try {
      const token = await accessToken();
      const photo: Picture = { data: image, mime: mimeType as string };
      // The function is cut off at 120 seconds: 20 for each check and 70 for the edit.
      const make = async (): Promise<Picture> => {
        // From here Google may charge, even if the answer never arrives; a refusal is free.
        billed = true;
        const res = await fetch(GEMINI_URL, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
          body: JSON.stringify(buildEditBody(AI_MODEL.value(), op as AiOp, text, image, mimeType as string, aspect as string)),
          signal: AbortSignal.timeout(70_000),
        });
        if (!res.ok) {
          billed = false;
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
        return out;
      };
      const result = await guardedEdit({ op: op as AiOp, text, photo }, (question, pictures) => askSafety(token, uid, op as AiOp, question, pictures), make);
      if (!result.ok) {
        if (result.verdict === 'block') throw await blockEdit(uid, op as AiOp, result.stage);
        logger.error('AI edit stopped: the safety check gave no clear answer', { uid, op, stage: result.stage });
        throw new HttpsError('unavailable', CHECK_FAILED);
      }
      logger.info('AI edit done', { uid, op, used, limit });
      failed = false;
      return { image: result.picture.data, mimeType: result.picture.mime, used, limit };
    } catch (err) {
      if (err instanceof HttpsError) throw err;
      // A timeout, a dropped connection or an answer that isn't JSON.
      logger.error('Gemini request did not finish', { uid, op, model: AI_MODEL.value(), err: String(err) });
      throw new HttpsError('unavailable', 'AI is busy right now. Please try again in a moment. You weren’t charged an edit.');
    } finally {
      await finishEdit(uid, month, taken, { failed, billed });
    }
  },
);
