/** Every finished photo stays in memory as a base64 string until it is downloaded, so a run is stopped before it holds too much. */
export const HELD_BYTES_CAP = 400 * 1024 * 1024;

/** Whether keeping `next` more bytes on top of the `total` already held goes over `cap`. */
export const heldBytesExceeded = (total: number, next: number, cap: number = HELD_BYTES_CAP): boolean => total + next > cap;
