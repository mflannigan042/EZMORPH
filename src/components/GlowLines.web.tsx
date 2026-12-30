import { useEffect, useRef, type ComponentRef } from 'react';
import { PixelRatio, View } from 'react-native';

import { isBusy } from '@/lib/busy';
import { useReducedMotion } from '@/lib/useReducedMotion';

import { STILL_TIME, glowClock, glowGlsl, glowUniforms } from './logoGlowShader';

const CORNERS = `attribute vec2 corner; void main() { gl_Position = vec4(corner, 0.0, 1.0); }`;

/** A canvas that draws the light at a moment, or null when the browser can't. */
function painter(width: number, height: number, logo: number) {
  const canvas = document.createElement('canvas');
  const dense = PixelRatio.get();
  canvas.width = Math.round(width * dense);
  canvas.height = Math.round(height * dense);
  canvas.style.cssText = `display:block;width:${width}px;height:${height}px`;
  const gl = canvas.getContext('webgl', { antialias: false, depth: false, powerPreference: 'low-power' });
  const program = gl?.createProgram();
  if (!gl || !program) return null;
  for (const [type, source] of [[gl.VERTEX_SHADER, CORNERS], [gl.FRAGMENT_SHADER, glowGlsl()]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'corner');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  gl.viewport(0, 0, canvas.width, canvas.height);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const { soft } = glowUniforms(width, height, STILL_TIME, logo);
  gl.uniform2f(at('size'), width, height);
  gl.uniform1f(at('dense'), dense);
  gl.uniform1f(at('logo'), logo);
  gl.uniform1f(at('soft'), soft);
  const time = at('time');
  return {
    canvas,
    draw: (now: number) => {
      gl.uniform1f(time, now);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    // Browsers allow only a few of these at once, so it is given back, not left for later.
    free: () => {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
    },
  };
}

/**
 * The moving lines behind the logo, drawn straight to the graphics chip. They are on every page of a computer's layout,
 * so they must cost next to nothing: React and Skia have no part in it. Phones use GlowLines.tsx.
 */
export function GlowLines({ width, height, logo }: { width: number; height: number; logo: number }) {
  const reduced = useReducedMotion();
  const box = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    const light = painter(width, height, logo);
    if (!light) return;
    (box.current as unknown as HTMLElement | null)?.appendChild(light.canvas);
    let frame = 0;
    if (reduced) light.draw(STILL_TIME);
    else {
      const clock = glowClock(isBusy);
      const tick = (now: number) => {
        frame = requestAnimationFrame(tick);
        const time = clock(now);
        if (time !== null) light.draw(time);
      };
      frame = requestAnimationFrame(tick);
    }
    return () => {
      cancelAnimationFrame(frame);
      light.free();
    };
  }, [width, height, logo, reduced]);
  return <View ref={box} style={{ width, height }} />;
}
