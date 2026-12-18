/** Phones pick photos with the native picker instead; see `webImport.web.ts` for the web version. */
export function useWebImport(
  _onPhoto: (uri: string, warning: string | null) => Promise<void>,
  _onFail: (message: string) => void,
) {
  return { dragging: false, choose: () => {} };
}
