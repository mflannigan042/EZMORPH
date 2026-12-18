/**
 * Removes personal data from an error report before it leaves the device.
 * Plain TypeScript with no SDK imports, so it can be unit-tested with `node --test`.
 *
 * What is kept: the error, the stack, the app version, the platform and a random account ID.
 * What is removed: email addresses, phone numbers, IP address, cookies, request bodies, the
 * query part of every address (an emailed sign-in link carries a one-time code there), long
 * encoded blobs (a photo sent for an AI edit is base64), and console output.
 */

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const US_PHONE = /(?<![\d])(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}(?![\d])/g;
const DATA_URI = /data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/gi;
// A long run of base64 characters can only be an encoded file, never a message.
const LONG_BLOB = /[A-Za-z0-9+/=]{200,}/g;
const URL_WITH_QUERY = /(https?:\/\/[^\s"'<>?#]+)[?#][^\s"'<>]*/g;

/** Message text with emails, phone numbers, encoded files and address queries replaced. */
export function scrubText(text: string): string {
  return text
    .replace(DATA_URI, '[file]')
    .replace(LONG_BLOB, '[file]')
    .replace(URL_WITH_QUERY, '$1')
    .replace(EMAIL, '[email]')
    .replace(US_PHONE, '[phone]');
}

/** An address without its query string or fragment. Anything that isn't an address comes back scrubbed as text. */
export function scrubUrl(url: string): string {
  return scrubText(url.replace(/[?#].*$/, ''));
}

type Crumb = { category?: string; message?: string; data?: { [key: string]: unknown } };

/** The parts of an error event this file touches. The Sentry event type fits this shape. */
export type ScrubbableEvent = {
  message?: string;
  user?: { id?: string | number };
  request?: { url?: string };
  exception?: { values?: { value?: string }[] };
  breadcrumbs?: Crumb[];
  extra?: unknown;
};

/** Breadcrumb data that is safe to keep: how the request went, never what was in it. */
const KEPT_CRUMB_DATA = ['status_code', 'method', 'reason'] as const;

export function scrubBreadcrumb<T extends Crumb>(crumb: T): T | null {
  // Console output can hold anything the code printed, so it never leaves the device.
  if (crumb.category === 'console') return null;
  const data: Record<string, unknown> = {};
  for (const key of KEPT_CRUMB_DATA) if (crumb.data && key in crumb.data) data[key] = crumb.data[key];
  if (typeof crumb.data?.url === 'string') data.url = scrubUrl(crumb.data.url);
  if (typeof crumb.data?.to === 'string') data.to = scrubUrl(crumb.data.to);
  if (typeof crumb.data?.from === 'string') data.from = scrubUrl(crumb.data.from);
  return {
    ...crumb,
    ...(crumb.message !== undefined ? { message: scrubText(crumb.message) } : null),
    data,
  };
}

/** Use as Sentry's `beforeSend`. Returns the same event with the personal data taken out. */
export function scrubEvent<T extends ScrubbableEvent>(event: T): T {
  const out: ScrubbableEvent = { ...event };

  // The account ID is a random Firebase ID. No email, name or IP address.
  const id = event.user?.id;
  out.user = id !== undefined && id !== '' ? { id: String(id) } : undefined;

  if (event.request) out.request = event.request.url ? { url: scrubUrl(event.request.url) } : undefined;
  if (typeof event.message === 'string') out.message = scrubText(event.message);
  if (event.exception?.values) {
    out.exception = {
      ...event.exception,
      values: event.exception.values.map((v) =>
        typeof v.value === 'string' ? { ...v, value: scrubText(v.value) } : v,
      ),
    };
  }
  if (event.breadcrumbs) {
    out.breadcrumbs = event.breadcrumbs.flatMap((c) => {
      const kept = scrubBreadcrumb(c);
      return kept ? [kept] : [];
    });
  }
  // We never attach extra data on purpose, so anything here came from a library.
  delete out.extra;
  return out as T;
}

/** Failures that mean "no connection", not "the app is broken". Not worth a report. */
const NETWORK_TEXT = /network request failed|failed to fetch|networkerror|load failed|network-request-failed|timed out|econnreset|offline/i;
const NETWORK_CODES = new Set(['auth/network-request-failed', 'functions/unavailable', 'unavailable']);

export function isNetworkNoise(error: unknown): boolean {
  const e = error as { code?: unknown; message?: unknown } | null;
  if (typeof e?.code === 'string' && NETWORK_CODES.has(e.code)) return true;
  return typeof e?.message === 'string' && NETWORK_TEXT.test(e.message);
}
