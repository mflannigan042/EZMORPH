/**
 * EZMorph's own icons, drawn on a 24 x 24 grid: a line drawing in the text color with a
 * touch of the accent. Plain strings, so they can be tested without React Native.
 */

type Art = (c: string, a: string) => string;

const spark = (x: number, y: number, r: number, fill: string) =>
  `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="${fill}" stroke="none"/>`;
const dot = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="none"/>`;

export const ICON_ART = {
  home: (c, a) =>
    `<path d="M3 11.5L12 4l9 7.5M5.5 10v10h13V10"/><rect x="9.5" y="13" width="5" height="7" rx="1" fill="${a}" stroke="none"/>`,
  images: (c, a) =>
    `<path d="M7 6V4.5h13.5V16H19"/><rect x="3" y="7" width="14" height="13" rx="2"/>${dot(7.5, 11.5, 1.6, a)}<path d="M4.5 18l4-4 2.5 2.5 2-2 3 3.5" stroke="${a}"/>`,
  resize: (c, a) =>
    `<rect x="3" y="11" width="10" height="10" rx="1.5"/><path d="M3 8V5a2 2 0 012-2h3M11 3h2M16 3h3a2 2 0 012 2v3M21 11v2M21 16v3a2 2 0 01-2 2h-3"/><path d="M11 13l6-6M12.5 7H17v4.5" stroke="${a}" stroke-width="2.2"/>`,
  crop: (c, a) => `<path d="M7 2.5V17h14.5"/><path d="M2.5 7H17v14.5" stroke="${a}"/>`,
  compress: (c, a) =>
    `<rect x="7" y="7" width="10" height="10" rx="1.5" fill="${a}" stroke="none"/><path d="M3 3l4 4M7 3.5V7H3.5M21 3l-4 4M17 3.5V7h3.5M3 21l4-4M7 20.5V17H3.5M21 21l-4-4M17 20.5V17h3.5"/>`,
  upscale: (c, a) =>
    `<rect x="3" y="13" width="8" height="8" rx="1.5"/><path d="M3 10V4.5A1.5 1.5 0 014.5 3h15A1.5 1.5 0 0121 4.5v15a1.5 1.5 0 01-1.5 1.5H14"/><path d="M11 13l6-6M12 6.5h5.5V12" stroke="${a}" stroke-width="2.2"/>`,
  sparkles: (c, a) =>
    `<path d="M4 20l9-9M11.5 9.5l3 3"/>${spark(17, 7, 5, a)}${spark(6.5, 6.5, 3, c)}${spark(18.5, 17.5, 3, c)}`,
  background: (c, a) =>
    `<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3.500 9L9 3.500M3.500 15L15 3.500M4 20.500L20.500 4M9 20.500L20.500 9M15 20.500l5.500-5.500" stroke="${a}"/>`,
  border: (c, a) =>
    `<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="7" y="7" width="10" height="10" rx="1" stroke="${a}" stroke-dasharray="3 2"/>`,
  filter: (c, a) =>
    `<circle cx="12" cy="8.5" r="5.5"/><circle cx="8" cy="15" r="5.5"/><circle cx="16" cy="15" r="5.5" stroke="${a}"/>${dot(12, 12.6, 2, a)}`,
  text: (c, a) =>
    `<path d="M3 7V4h12v3M9 4v13M6.5 17h5"/><path d="M13 13v-1.5h8V13M17 11.5V20M15.5 20h3" stroke="${a}"/>`,
  sticker: (c, a) =>
    `<path d="M14 3H6a3 3 0 00-3 3v12a3 3 0 003 3h12a3 3 0 003-3v-8z"/><path d="M14 3v4a3 3 0 003 3h4z" fill="${a}" stroke="${a}"/>${dot(8.5, 11, 1.3, c)}${dot(13, 11, 1.3, c)}<path d="M8 15c1.5 2.3 5 2.3 6.5 0"/>`,
  batch: (c, a) =>
    `<path d="M12 3l9 4.5-9 4.5-9-4.5z" fill="${a}" stroke="${a}"/><path d="M3 12l9 4.5 9-4.5M3 16.5L12 21l9-4.5"/>`,
  collage: (c, a) =>
    `<rect x="3" y="3" width="8" height="11" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5" fill="${a}" stroke="${a}"/><rect x="3" y="17" width="8" height="4" rx="1.5"/><rect x="14" y="13" width="7" height="8" rx="1.5"/>`,
  video: (c, a) =>
    `<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M3 9l-.5-3.5 17-3L20 6 3 9M7 5l3 3M12.5 4l3 3"/><path d="M10 12.5l5 2.5-5 2.5z" fill="${a}" stroke="${a}"/>`,
  settings: (c, a) =>
    `<path d="M3 6h10M19 6h2M3 12h2M11 12h10M3 18h9M18 18h3"/><circle cx="16" cy="6" r="2.6" stroke="${a}"/><circle cx="8" cy="12" r="2.6" stroke="${a}"/><circle cx="15" cy="18" r="2.6" stroke="${a}"/>`,
  undo: (c, a) => `<path d="M8 4L3.5 8.5 8 13" stroke="${a}" stroke-width="2.4"/><path d="M4 8.5h10a5.5 5.5 0 010 11H8"/>`,
  redo: (c, a) => `<path d="M16 4l4.5 4.5L16 13" stroke="${a}" stroke-width="2.4"/><path d="M20 8.5H10a5.5 5.5 0 000 11h6"/>`,
  back: (c, a) => `<path d="M11 5l-7 7 7 7" stroke="${a}" stroke-width="2.4"/><path d="M5 12h15"/>`,
  next: (_c, a) => `<path d="M9 4.500l7.500 7.500L9 19.500" stroke="${a}" stroke-width="3"/>`,
  close: (c) => `<path d="M6 6l12 12M18 6L6 18"/>`,
  clearText: (c, a) =>
    `<path d="M9 5h11a1.5 1.5 0 011.5 1.5v11A1.5 1.5 0 0120 19H9l-6.5-7z"/><path d="M11.5 9l6 6M17.5 9l-6 6" stroke="${a}" stroke-width="2.2"/>`,
  download: (c, a) => `<path d="M4 15v4a2 2 0 002 2h12a2 2 0 002-2v-4"/><path d="M12 3v12M7 10l5 5 5-5" stroke="${a}"/>`,
  copy: (c, a) => `<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 4.5V4a1.5 1.5 0 00-1.5-1.5h-10A2 2 0 002.5 4.500v10A1.5 1.5 0 004 16h.5" stroke="${a}"/>`,
  camera: (c, a) => `<path d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13.5" r="3.5" stroke="${a}"/>`,
  upload: (c, a) =>
    `<rect x="3" y="7" width="14" height="14" rx="2"/><path d="M4.5 19l4-5 3 3.500 2-2 2.500 3.500"/><path d="M18.5 9V2.500M15.500 5.500l3-3 3 3" stroke="${a}" stroke-width="2.2"/>`,
  check: (c) => `<path d="M4 12.500l5.500 5.500L20 7" stroke-width="2.4"/>`,
  eyedropper: (c, a) => `<path d="M14 6l4 4M15 9L5 19l-2 2 1-4L14 7"/><path d="M14 6l3-3a2.800 2.800 0 014 4l-3 3z" fill="${a}" stroke="${a}"/>`,
  selector: (c, a) => `<path d="M7 9l5-5 5 5"/><path d="M7 15l5 5 5-5" stroke="${a}"/>`,
  moveBackward: (c, a) =>
    `<path d="M11 3h9a1 1 0 011 1v9a1 1 0 01-1 1h-3"/><rect x="3" y="10" width="11" height="11" rx="1.500" fill="${a}" stroke="${a}"/><path d="M5 3v4M3 5.500L5 7.500l2-2"/>`,
  moveForward: (c, a) =>
    `<path d="M7 17H4a1 1 0 01-1-1V4a1 1 0 011-1h11a1 1 0 011 1v3"/><rect x="10" y="10" width="11" height="11" rx="1.500" fill="${a}" stroke="${a}"/><path d="M20 7V3M18 4.500L20 2.500l2 2"/>`,
  pinch: (c, a) =>
    `<path d="M10 14l-6 6M4 14.500V20h5.500"/><path d="M14 10l6-6M14.500 4H20v5.500" stroke="${a}"/>`,
  trash: (c, a) => `<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/><path d="M10 11v6M14 11v6" stroke="${a}"/>`,
  help: (c, a) => `<circle cx="12" cy="12" r="9"/><path d="M9.300 9.300a2.800 2.800 0 115 1.700c-1 1.100-2.300 1.400-2.300 3" stroke="${a}" stroke-width="2.2"/><path d="M12 17.200v.1" stroke="${a}" stroke-width="2.6"/>`,
  star: (c) =>
    `<path d="M12 2.600l2.900 5.900 6.500.950-4.700 4.600 1.100 6.450-5.800-3.050-5.800 3.050 1.100-6.450-4.700-4.600 6.500-.950z" fill="${c}" stroke="${c}"/>`,
  lock: (c) => `<rect x="4.500" y="10.500" width="15" height="10.500" rx="2" fill="${c}"/><path d="M8 10.500V7.500a4 4 0 018 0v3" stroke-width="2.4"/>`,
} satisfies Record<string, Art>;

export type IconName = keyof typeof ICON_ART;

export function iconSvg(name: IconName, color: string, accent: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON_ART[name](color, accent)}</svg>`;
}
