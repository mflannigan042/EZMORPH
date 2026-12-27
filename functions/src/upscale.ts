import { applicationDefault } from 'firebase-admin/app';
import * as logger from 'firebase-functions/logger';
import { defineString } from 'firebase-functions/params';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

import { allowanceFor, finishEdit, takeOne } from './ai.js';
import { monthKey } from './aiRules.js';
import { buildUpscaleBody, cleanUpscale, imageFromUpscale } from './upscaleRules.js';

/**
 * Google's Imagen upscale model on Vertex AI. It is a preview model, so Google may rename or retire
 * it: change this value (and redeploy) instead of the code. See docs/ROADMAP.md.
 */
const UPSCALE_MODEL = defineString('UPSCALE_MODEL', { default: 'imagen-4.0-upscale-preview' });
const VERTEX_LOCATION = defineString('VERTEX_LOCATION', { default: 'us-central1' });
/** Off switch: set to "false" and redeploy to turn enlarging off without an app update. */
const UPSCALE_ENABLED = defineString('UPSCALE_ENABLED', { default: 'true' });

const NOT_NOW = 'Enlarging photos isn’t available right now. Please try again later. You weren’t charged an edit.';

/** An access token for the function's own service account (it needs the "Vertex AI User" role). */
async function accessToken(): Promise<string> {
  const { access_token } = await applicationDefault().getAccessToken();
  return access_token;
}

/**
 * Enlarges a photo 2x, 3x or 4x with Google's Vertex AI upscaler and returns the bigger picture.
 * The photo is sent to Google Cloud for this enlargement only; nothing is kept here after the answer
 * goes back. It counts as one AI edit, and a failed enlargement is given back.
 */
export const upscaleImage = onCall({ timeoutSeconds: 120, memory: '512MiB' }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in again to continue.');
  if (UPSCALE_ENABLED.value() !== 'true') throw new HttpsError('unavailable', NOT_NOW);

  const checked = cleanUpscale(request.data);
  if (!checked.ok) throw new HttpsError('invalid-argument', checked.message);
  const { image, factor } = checked.req;

  const { limits } = await allowanceFor(uid);
  const month = monthKey(new Date());
  const { used, slot } = await takeOne(uid, limits, month);
  const limit = limits.aiEditsPerMonth;
  let failed = true;

  try {
    const project = process.env.GCLOUD_PROJECT ?? 'ezmorph-a56a4';
    const location = VERTEX_LOCATION.value();
    const url = `https://${location}-aiplatform.googleapis.com/v1/projects/${project}/locations/${location}/publishers/google/models/${UPSCALE_MODEL.value()}:predict`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${await accessToken()}` },
      body: JSON.stringify(buildUpscaleBody(image, factor)),
      signal: AbortSignal.timeout(100_000),
    });
    if (!res.ok) {
      // 404 here usually means Google retired or renamed the model: change UPSCALE_MODEL.
      logger.error('Vertex AI upscale failed', { uid, status: res.status, model: UPSCALE_MODEL.value(), body: (await res.text()).slice(0, 500) });
      if (res.status === 400) {
        throw new HttpsError('failed-precondition', 'Google couldn’t enlarge that photo. Try a different photo. You weren’t charged an edit.');
      }
      throw new HttpsError('unavailable', NOT_NOW);
    }
    const out = imageFromUpscale(await res.json());
    if (!out) {
      logger.warn('Vertex AI returned no image', { uid });
      throw new HttpsError('failed-precondition', 'Google couldn’t enlarge that photo. Try a different photo. You weren’t charged an edit.');
    }
    logger.info('Upscale done', { uid, factor, used, limit });
    failed = false;
    return { image: out.data, mimeType: out.mime, used, limit };
  } catch (err) {
    if (err instanceof HttpsError) throw err;
    logger.error('Vertex AI upscale did not finish', { uid, model: UPSCALE_MODEL.value(), err: String(err) });
    throw new HttpsError('unavailable', NOT_NOW);
  } finally {
    await finishEdit(uid, month, slot, failed);
  }
});
