/** Photos picked or dropped on the web are blob addresses that hold the file in memory until released. Other addresses are left alone. */
export function releaseUri(uri: string | null | undefined): void {
  if (uri?.startsWith('blob:') && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(uri);
}
