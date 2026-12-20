/** Thrown inside an export when the user pressed Cancel. Not an error: nothing is shown but "canceled". */
export class ExportCanceled extends Error {
  constructor() {
    super('Export canceled');
    this.name = 'ExportCanceled';
  }
}

/** Which step of an export failed: drawing the picture, making the file, or saving and sharing it. */
export type ExportStage = 'draw' | 'encode' | 'save';

export class ExportError extends Error {
  readonly stage: ExportStage;
  readonly original: unknown;

  constructor(stage: ExportStage, original: unknown) {
    super(`Export failed while trying to ${stage}`);
    this.name = 'ExportError';
    this.stage = stage;
    this.original = original;
  }
}

/** `format` is the label people see: JPG, WebP or PNG. */
export type ExportContext = { width: number; height: number; format: string };

const text = (err: unknown): string => {
  const e = err as { message?: unknown; name?: unknown } | null;
  return `${typeof e?.name === 'string' ? e.name : ''} ${typeof e?.message === 'string' ? e.message : ''}`;
};

const OUT_OF_MEMORY = /out of memory|memory|allocation|array length|buffer size|too large/i;
const OUT_OF_SPACE = /no space|ENOSPC|storage|quota|disk full/i;
const NO_PERMISSION = /permission|not allowed|denied|unauthori[sz]ed/i;

/** A plain sentence saying what failed and what to try, for the line under the editor. */
export function describeExportError(err: unknown, ctx: ExportContext): string {
  const stage = err instanceof ExportError ? err.stage : null;
  const cause = err instanceof ExportError ? err.original : err;
  const detail = text(cause);
  const size = `${ctx.width.toLocaleString('en-US')} × ${ctx.height.toLocaleString('en-US')} px`;

  if (stage === 'save') {
    if (OUT_OF_SPACE.test(detail)) return 'Your device is out of storage space, so the file couldn’t be saved. Free some space and try again.';
    if (NO_PERMISSION.test(detail)) return 'EZMorph isn’t allowed to save the file. Turn on photo access for EZMorph in Settings, then try again.';
    return 'The picture was made, but saving or sharing it failed. Try Export again.';
  }
  if (OUT_OF_MEMORY.test(detail)) {
    return `There isn’t enough memory to make a ${size} picture. Close other apps, or choose a smaller size, then try again.`;
  }
  if (stage === 'encode') {
    const other = ctx.format === 'JPG' ? 'PNG' : 'JPG';
    return `EZMorph couldn’t make a ${ctx.format} file at ${size}. Try ${other}, or choose a smaller size.`;
  }
  if (stage === 'draw') {
    return `EZMorph couldn’t draw the picture at ${size}. Try a smaller size, or open the photo again.`;
  }
  return 'Export didn’t work. Try again, or choose a smaller size.';
}
