import { FieldValue } from 'firebase-admin/firestore';
import * as logger from 'firebase-functions/logger';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

import { db } from './config.js';
import { cleanReport, dayKey, reserveReport, type ReportCount } from './reportRules.js';

const REPORTS = 'aiReports';
const LIMITS = 'reportLimits';

/**
 * Takes a report about an offensive or harmful AI result (Google Play requires an in-app way
 * to send one). Text only: the photo and the result are never sent here. Each report is a
 * document in `aiReports` for the owner to read in the Firebase console.
 */
export const reportAiResult = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in again to continue.');

  const checked = cleanReport(request.data);
  if (!checked.ok) throw new HttpsError('invalid-argument', checked.message);

  const day = dayKey(new Date());
  const limitRef = db.collection(LIMITS).doc(uid);
  await db.runTransaction(async (tx) => {
    const r = reserveReport((await tx.get(limitRef)).data() as Partial<ReportCount> | undefined, day);
    if (!r.ok) throw new HttpsError('resource-exhausted', 'You’ve sent a lot of reports today. Please try again tomorrow.');
    tx.set(limitRef, r.count);
  });

  await db.collection(REPORTS).add({ uid, ...checked.report, createdAt: FieldValue.serverTimestamp() });
  logger.warn('AI result reported', { uid, op: checked.report.op, reason: checked.report.reason });
  return { received: true };
});

/** Removes a user's reports and their daily counter when they delete their account. */
export async function deleteReportsFor(uid: string): Promise<void> {
  await db.collection(LIMITS).doc(uid).delete();
  for (;;) {
    const batch = await db.collection(REPORTS).where('uid', '==', uid).limit(400).get();
    if (batch.empty) return;
    const write = db.batch();
    batch.docs.forEach((d) => write.delete(d.ref));
    await write.commit();
  }
}
