/**
 * Rules for reports about AI results that need no Firebase or network, so they can be tested directly.
 * A report is text only: the photo is never sent, so the "we don't store your photos" promise holds.
 */

export const REPORT_OPS = ['expand', 'background', 'remove', 'cutout', 'upscale'] as const;
export const REPORT_REASONS = ['sexual', 'harmful', 'misleading', 'rights', 'other'] as const;
export const MAX_NOTE_CHARS = 500;
/** Reports one person can send per UTC day. Stops a script from filling the database. */
export const MAX_REPORTS_PER_DAY = 10;

export type ReportOp = (typeof REPORT_OPS)[number];
export type ReportReason = (typeof REPORT_REASONS)[number];
export type CleanReport = { op: ReportOp; reason: ReportReason; note: string };

/** Checks what the app sent and returns it trimmed, or the message to show the user. */
export function cleanReport(data: unknown): { ok: true; report: CleanReport } | { ok: false; message: string } {
  const { op, reason, note } = (data ?? {}) as { op?: unknown; reason?: unknown; note?: unknown };
  if (!(REPORT_OPS as readonly unknown[]).includes(op)) return { ok: false, message: 'Unknown AI tool.' };
  if (!(REPORT_REASONS as readonly unknown[]).includes(reason)) return { ok: false, message: 'Choose a reason first.' };
  if (note !== undefined && typeof note !== 'string') return { ok: false, message: 'The note must be text.' };
  const clean = (note ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NOTE_CHARS);
  return { ok: true, report: { op: op as ReportOp, reason: reason as ReportReason, note: clean } };
}

export type ReportCount = { day: string; count: number };

/** UTC day, e.g. 2026-12-18. */
export function dayKey(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/** Counts one more report today, or says the daily limit is reached. */
export function reserveReport(stored: Partial<ReportCount> | undefined, day: string): { ok: boolean; count: ReportCount } {
  const used = stored?.day === day && typeof stored.count === 'number' ? stored.count : 0;
  if (used >= MAX_REPORTS_PER_DAY) return { ok: false, count: { day, count: used } };
  return { ok: true, count: { day, count: used + 1 } };
}
