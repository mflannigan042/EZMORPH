import { createElement } from 'react';

/** Web: the browser's own video player, scaled to fit a box. */
export function VideoPlayer({ uri, width, height }: { uri: string; width: number; height: number }) {
  return createElement('video', {
    src: uri,
    controls: true,
    playsInline: true,
    preload: 'metadata',
    'aria-label': `Preview of the finished video, ${width} by ${height}`,
    style: { width: '100%', maxHeight: 420, aspectRatio: `${width} / ${height}`, background: '#000', borderRadius: 8, objectFit: 'contain' },
  });
}
