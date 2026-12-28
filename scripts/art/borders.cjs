/**
 * Draws the picture borders from nothing but shapes and noise, so the art is ours. Run: node scripts/art/borders.cjs <out dir>
 * It writes PNGs; turn them into assets/images/art-*.webp (quality 86). Needs Playwright with Chromium.
 *
 * A strip's top edge is the outside of the frame and 100 units is the border's width. It repeats along each side.
 */
const { chromium } = require('playwright');
const fs = require('fs');

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const { PI, sin, cos, round } = Math;
const n = (v) => round(v * 100) / 100;
const pt = (x, y, a, r) => [x + r * cos(a), y + r * sin(a)];
const poly = (ps, close = true) => `M${ps.map((p) => `${n(p[0])} ${n(p[1])}`).join('L')}${close ? 'Z' : ''}`;
const path = (d, a) => `<path d="${d}" ${a}/>`;
const dot = (x, y, r, fill, more = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${fill}" ${more}/>`;
const bar = (y0, y1, L, fill) => `<rect x="-5" y="${y0}" width="${L + 10}" height="${y1 - y0}" fill="${fill}"/>`;
const at = (x, y, deg, s, inner) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(deg)}) scale(${s})">${inner}</g>`;
/** Drawn again a tile to each side, so what crosses an end comes back in at the other. */
const wrap = (L, inner) => [-L, 0, L].map((x) => `<g transform="translate(${x} 0)">${inner}</g>`).join('');

/** A leaf from (0,0) pointing right, `bend` lifting its tip. */
const leaf = (len, wid, bend = 0) => `M0 0C${n(len * 0.25)} ${n(-wid + bend * 0.2)} ${n(len * 0.7)} ${n(-wid * 0.8 + bend * 0.7)} ${n(len)} ${n(bend)}C${n(len * 0.75)} ${n(wid * 0.5 + bend * 0.6)} ${n(len * 0.3)} ${n(wid + bend * 0.1)} 0 0Z`;
/** A curl that gets thinner toward its middle, as a filled shape. */
function curl(x, y, r, from, turns, wide, dir = 1, end = 0.12) {
  const [out, back] = [[], []];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    const rr = r * (1 - t * (1 - end));
    const w = (wide * sin(PI * Math.min(1, t * 0.92 + 0.08)) ** 0.6 * (1 - t * 0.55)) / 2;
    const a = from + dir * t * turns * 2 * PI;
    out.push(pt(x, y, a, rr + w));
    back.push(pt(x, y, a, Math.max(0, rr - w)));
  }
  return poly([...out, ...back.reverse()]) + `M${n(x + wide * 0.45)} ${n(y)}a${n(wide * 0.45)} ${n(wide * 0.45)} 0 1 0 ${n(-wide * 0.9)} 0a${n(wide * 0.45)} ${n(wide * 0.45)} 0 1 0 ${n(wide * 0.9)} 0Z`;
}
const spiral = (x, y, r, from, turns, dir = 1, end = 0.15) => poly(Array.from({ length: 50 }, (_, i) => pt(x, y, from + (dir * i * turns * 2 * PI) / 49, r * (1 - (i / 49) * (1 - end)))), false);

function daisy(petals, len, wid, fill, line, core) {
  let s = '';
  for (let i = 0; i < petals; i++) s += `<g transform="rotate(${(360 / petals) * i})">${path(`M3 0C${len * 0.4} ${-wid} ${len} ${-wid * 1.15} ${len} 0C${len} ${wid * 1.15} ${len * 0.4} ${wid} 3 0Z`, `fill="${fill}" stroke="${line}" stroke-width=".8"`)}</g>`;
  return s + core;
}

// ---- Painted folk borders
function folkFlowers() {
  const L = 180;
  const scroll = (flip) => {
    const stem = 'M14 45C26 30 34 52 46 40S62 18 78 26';
    let s = path(stem, 'fill="none" stroke="#C9682C" stroke-width="5" stroke-linecap="round"') + path(stem, 'fill="none" stroke="#F0A25C" stroke-width="1.6" stroke-linecap="round"');
    s += path('M18 51C32 42 38 58 52 47S68 28 80 33', 'fill="none" stroke="#A84B22" stroke-width="2.4" stroke-linecap="round"');
    // The red curl, with a cream line inside.
    s += path(curl(31, 23, 9.5, 2.4, 1.2, 7, 1), 'fill="#C5232B"') + path(spiral(31, 23, 9.5, 2.4, 1.1), 'fill="none" stroke="#F6D7C0" stroke-width="1"');
    s += at(36, 38, 70, 1, path(leaf(12, 3.6, 2), 'fill="#E2803C" stroke="#FBE3C4" stroke-width=".6"')) + at(52, 24, -70, 1, path(leaf(11, 3.4, 2), 'fill="#C5232B" stroke="#FBE3C4" stroke-width=".6"'));
    s += path(curl(61, 46, 8, -0.9, 1.25, 4.5, 1), 'fill="#F3EFE6"');
    // A ladder of small green leaves.
    for (let i = 0; i < 8; i++) s += at(43 + i * 4.3, 27 - 9 * sin(0.4 + i * 0.36), -60 - i * 6, 1, path(leaf(7.5, 2.4, 1), 'fill="#2E9A55" stroke="#BFE3B4" stroke-width=".4"'));
    for (let i = 0; i < 11; i++) s += dot(20 + i * 5, 54.5 + 2.4 * sin(i * 0.75), 0.9, '#FFF8EA');
    s += at(47, 52, 25, 1, path(leaf(11, 3.4, 2), 'fill="#E2803C" stroke="#FBE3C4" stroke-width=".6"')) + at(70, 37, 60, 1, path(leaf(11, 3.4, -2), 'fill="#C5232B" stroke="#FBE3C4" stroke-width=".6"'));
    s += at(20, 34, -100, 1, path(leaf(10, 3, 2), 'fill="#2E9A55"')) + at(74, 20, -20, 1, path(leaf(9, 3, 2), 'fill="#E2803C" stroke="#FBE3C4" stroke-width=".6"')) + at(16, 18, 20, 1, path(leaf(8, 2.6, 0), 'fill="#E9B79A"'));
    return flip ? `<g transform="translate(0 67) scale(1 -1)">${s}</g>` : s;
  };
  let s = bar(0, 100, L, '#1C3FA0') + bar(5, 61, L, '#33232F') + bar(7, 8.2, L, '#B5743C') + bar(58.2, 59.4, L, '#B5743C') + bar(66, 94, L, '#F6EBCF') + bar(94, 100, L, '#17181F') + bar(67.5, 68.6, L, '#C8325A') + bar(91, 92.1, L, '#C8325A');
  let inner = scroll(false) + `<g transform="translate(90 0)">${scroll(true)}</g>`;
  inner += flower('#7FC1DC', 0) + flower('#A795DC', 90);
  // The pink vine.
  const wave = Array.from({ length: 61 }, (_, i) => [i * 3, 80 + 4.5 * sin((i / 60) * 6 * PI)]);
  inner += path(poly(wave, false), 'fill="none" stroke="#C8325A" stroke-width="1.7"');
  for (let i = 0; i < 6; i++) inner += at(15 + i * 30, 80 + (i % 2 ? -4 : 4), i % 2 ? 28 : -28, 1, path(leaf(15, 4.6, i % 2 ? 2 : -2), 'fill="#D93A63" stroke="#8E1D3C" stroke-width=".6"'));
  return { w: L, h: 100, s: s + wrap(L, inner) };
}
const flower = (fill, x) => at(x, 33, 0, 1, Array.from({ length: 12 }, (_, i) => dot(...pt(0, 0, ((i + 0.5) * PI) / 6, 22.5), 1.5, '#FFFDF4')).join('') + daisy(12, 21, 4.1, fill, '#F7F4EC', dot(0, 0, 7.4, '#FFF3DA') + dot(0, 0, 5.4, '#C5232B') + dot(-1.4, -1.6, 1.7, '#EE7A63')));

function painted({ edge, dark, ground, light, bloom }) {
  const L = 120;
  let s = bar(0, 100, L, '#15151A') + bar(0, 9, L, edge) + bar(11, 57, L, ground) + bar(60, 66.5, L, light) + bar(68, 73.5, L, light) + bar(76, 92, L, edge) + bar(94.5, 96, L, light);
  let inner = '';
  // Leaves in light brush strokes, running off a stem that waves between the flowers.
  const wave = (x) => 34 + 9 * sin((x / 60) * 2 * PI);
  inner += path(poly(Array.from({ length: 61 }, (_, i) => [i * 2, wave(i * 2)]), false), `fill="none" stroke="${light}" stroke-width="1.5"`);
  for (let i = 0; i < 20; i++) {
    const x = i * 6 + 2;
    const up = i % 2 ? 1 : -1;
    const lean = 40 + 20 * sin(i * 1.9);
    inner += at(x, wave(x), up * lean, 1, path(leaf(17, 4.4, up * 3), `fill="${i % 3 ? light : dark}" fill-opacity="${i % 3 ? 0.8 : 1}" stroke="${i % 3 ? '#15151A' : light}" stroke-width=".8"`) + path('M3 0L13 ' + up * 2, `stroke="#15151A" stroke-width=".9" fill="none"`));
  }
  for (let i = 0; i < 24; i++) inner += path(spiral(i * 5 + 2, i % 2 ? 15.5 : 52.5, 2.6, i, 1.1), `fill="none" stroke="${light}" stroke-width=".9"`);
  inner += bloom(0) + bloom(60);
  return { w: L, h: 100, s: s + wrap(L, inner) };
}
const yellowBloom = (x) => at(x, 34, 45, 1, `<rect x="-11" y="-11" width="22" height="22" rx="2" fill="#15151A"/><rect x="-9" y="-9" width="18" height="18" rx="1.5" fill="#F4F0DC"/>` + [45, 135, 225, 315].map((a) => at(0, 0, a, 1, path(leaf(10, 3, 0), 'fill="#CDBB2E" stroke="#15151A" stroke-width=".6"'))).join('') + dot(0, 0, 2.6, '#15151A') + dot(0, 0, 1.2, '#F4F0DC'));
const redBloom = (x) => at(x, 34, 0, 1, dot(0, 0, 16.5, '#22242C') + daisy(8, 15.5, 4.4, '#F5F1EA', '#22242C', dot(0, 0, 5.6, '#22242C') + dot(0, 0, 4.6, '#DB2B20') + dot(-1, -1, 1.4, '#F7A08C')));

function paisley() {
  const L = 110;
  let s = bar(0, 100, L, '#17140F') + bar(0, 6, L, '#D11F27') + bar(8, 58, L, '#2F7A2B') + bar(61, 74, L, '#FBF5E6') + bar(77, 95, L, '#EE9A1C');
  const sun = at(0, 33, 0, 1, Array.from({ length: 16 }, (_, i) => dot(...pt(0, 0, (i * PI) / 8, 14.5), 1.9, '#FFF9E8')).join('') + Array.from({ length: 16 }, (_, i) => `<g transform="rotate(${22.5 * i})">${path('M8 0L12.6 0', 'stroke="#FFF9E8" stroke-width="1"')}</g>`).join('') + dot(0, 0, 8.4, '#F6C21C') + dot(0, 0, 6, '#E2571B') + dot(0, 0, 3, '#C41A20') + dot(-0.8, -0.8, 1, '#FFE2A0'));
  const drop = (k) => `M${31 * k} ${-17 * k}C${18 * k} ${-24 * k} ${-14 * k} ${-25 * k} ${-24 * k} ${-6 * k}C${-32 * k} ${11 * k} ${-13 * k} ${22 * k} ${3 * k} ${20 * k}C${20 * k} ${18 * k} ${24 * k} ${3 * k} ${18 * k} ${-6 * k}C${20 * k} ${-13 * k} ${26 * k} ${-14 * k} ${31 * k} ${-17 * k}Z`;
  let p = path(drop(1), 'fill="#2F7A2B" stroke="#F2D53A" stroke-width="1.8"') + path(drop(0.8), 'fill="#5B9A2E" stroke="#F2D53A" stroke-width="1" stroke-dasharray=".2 2.6" stroke-linecap="round"') + path(drop(0.62), 'fill="#1F5E22" stroke="#F2D53A" stroke-width="1.1"');
  for (let i = 0; i < 5; i++) p += at(-3, 5, -150 + i * 30, 1, path(leaf(11.5, 3, 0), `fill="${i % 2 ? '#FFF9E8' : '#F6C21C'}"`));
  p += dot(-3, 5, 4, '#C41A20') + dot(-3, 5, 1.6, '#FFF9E8');
  let inner = sun + at(55, 33, 0, 1, p);
  for (const [x, y, a, c] of [[20, 15, 30, '#8FD3E8'], [22, 51, -30, '#F4A9B8'], [90, 19, 150, '#F4A9B8'], [86, 50, 215, '#8FD3E8']]) inner += at(x, y, a, 1, [-38, 0, 38].map((d) => at(0, 0, d, 1, path(leaf(9.5, 2.4, 0), `fill="${c}"`))).join('') + dot(0, 0, 1.8, '#F6C21C'));
  for (let i = 0; i < 11; i++) {
    const x = i * 10;
    inner += path(`M${x} 64V71M${x - 2.6} 65.5L${x} 68L${x + 2.6} 65.5`, 'stroke="#C41A20" stroke-width="1.3" fill="none" stroke-linecap="round"') + dot(x + 5, 67.5, 1.1, '#C41A20');
    inner += path(spiral(x + 2, 86, 5, PI, 1.15, -1), 'fill="none" stroke="#A81A12" stroke-width="1.6" stroke-linecap="round"') + dot(x + 7, 91, 1.3, '#17140F') + dot(x + 7, 81.5, 0.9, '#FFF3C4');
  }
  return { w: L, h: 100, s: s + wrap(L, inner) };
}

// ---- Gold
const GOLD = `<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9BE62"/><stop offset=".5" stop-color="#C08A2C"/><stop offset="1" stop-color="#8F5C16"/></linearGradient>
<filter id="emb" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur in="SourceAlpha" stdDeviation="3.2" result="b"/>
<feSpecularLighting in="b" surfaceScale="6" specularConstant="1" specularExponent="17" lighting-color="#FFF0BE" result="s"><feDistantLight azimuth="235" elevation="38"/></feSpecularLighting>
<feDiffuseLighting in="b" surfaceScale="6" diffuseConstant="1.15" lighting-color="#FFF4DC" result="d"><feDistantLight azimuth="235" elevation="50"/></feDiffuseLighting>
<feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1.15" result="c"/><feComposite in="c" in2="s" operator="arithmetic" k2="1" k3=".75" result="l"/><feComposite in="l" in2="SourceAlpha" operator="in"/></filter>`;
/** A carved leaf: lobes fanning off a curved rib. */
const plume = (len, wid, bend, lobes = 4) => {
  let s = '';
  for (let i = lobes - 1; i >= 0; i--) {
    const t = 0.02 + (i / lobes) * 0.62;
    const [x, y] = [len * t, bend * t * t];
    const k = 1 - t * 0.6;
    s += at(x, y, -46 + t * 20, 1, path(leaf(wid * 1.55 * k, wid * 0.62 * k, wid * 0.4), '')) + at(x, y, 46 - t * 20, 1, path(leaf(wid * 1.45 * k, wid * 0.6 * k, -wid * 0.4), ''));
  }
  return s + path(leaf(len, wid * 0.42, bend), '');
};
const gold = (inner) => `<g fill="url(#g)" stroke="#6E430E" stroke-width=".7" stroke-linejoin="round" filter="url(#emb)">${inner}</g>`;
function goldBar() {
  const L = 60;
  let s = '';
  for (const [y0, y1] of [[58, 66], [69, 84], [87, 92]]) s += bar(y0, y1, L, 'url(#g)');
  return { w: L, h: 100, defs: GOLD, s: gold(s) + wrap(L, gold([0, 1, 2, 3].map((i) => `<ellipse cx="${7.5 + i * 15}" cy="76.5" rx="5" ry="3.6"/>`).join(''))) };
}
function goldCorner() {
  let s = '';
  for (const [x, y, r, from, turns, wide, dir] of [[62, 74, 36, 2.6, 1.5, 15, 1], [132, 100, 27, -2.4, 1.5, 12, -1], [126, 40, 26, 2.5, 1.5, 12, 1], [190, 74, 24, -2.6, 1.5, 11, -1], [186, 28, 17, 2.4, 1.4, 9, 1], [240, 48, 19, 2.6, 1.45, 9, 1], [240, 92, 13, -2.4, 1.3, 7, -1], [288, 72, 14, -2.5, 1.4, 7, -1], [106, 138, 15, 2.2, 1.4, 8, 1], [30, 36, 14, 1.2, 1.3, 8, 1]]) s += path(curl(x, y, r, from, turns, wide, dir), '');
  for (const [x, y, a, len, wid, bend] of [[14, 14, 45, 92, 25, 0], [44, 12, 6, 62, 17, 8], [92, 84, 34, 62, 19, 10], [84, 20, -4, 52, 14, 8], [146, 66, -6, 58, 16, -12], [146, 18, 4, 46, 13, 6], [206, 58, 10, 50, 13, -8], [158, 108, -16, 60, 14, -8], [204, 24, 14, 50, 12, 8], [256, 58, 8, 50, 11, 6], [252, 88, -10, 54, 10, 0], [296, 78, 0, 34, 8, 0], [74, 116, 50, 48, 15, 6]]) s += at(x, y, a, 1, plume(len, wid, bend));
  for (const [x, y, r] of [[62, 74, 7], [132, 100, 5.5], [126, 40, 5.5], [190, 74, 5], [186, 28, 4], [240, 48, 4], [98, 62, 4], [160, 46, 4], [218, 74, 3.4], [270, 40, 3.2], [272, 100, 2.8], [160, 128, 3]]) s += `<circle cx="${x}" cy="${y}" r="${r}"/>`;
  return { w: 330, h: 170, defs: GOLD, s: gold(s) };
}
/** Half of the ornament halfway along a side; the other half is its mirror picture. */
function goldCrest() {
  const s = at(0, 74, -90, 1, plume(58, 16, 0, 4)) + path(curl(24, 52, 17, 2.8, 1.3, 7, 1), '') + path(curl(56, 62, 13, -2.6, 1.25, 6, -1), '') + at(28, 76, -8, 1, plume(52, 11, -6)) + at(66, 66, 6, 1, plume(48, 8, 8)) + `<ellipse cx="0" cy="77" rx="16" ry="13"/><circle cx="0" cy="77" r="7"/><circle cx="24" cy="52" r="4"/><circle cx="56" cy="62" r="3.2"/><circle cx="112" cy="70" r="2.6"/>`;
  return { w: 120, h: 100, defs: GOLD, s: gold(s) };
}

const thin = (d, w = 2.5) => path(d, `fill="none" stroke="#D3A336" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`);
/** Bumps along an arc. */
const scallops = (x, y, r, from, to, count, size) => Array.from({ length: count }, (_, i) => {
  const [a, b] = [from + ((to - from) * i) / count, from + ((to - from) * (i + 1)) / count];
  const [p, q, m] = [pt(x, y, a, r), pt(x, y, b, r), pt(x, y, (a + b) / 2, r + size)];
  return `M${p.map(n)}Q${m.map(n)} ${q.map(n)}`;
}).join('');
const arc = (x, y, r, from, to) => poly(Array.from({ length: 30 }, (_, i) => pt(x, y, from + ((to - from) * i) / 29, r)), false);
function flourish() {
  // The line sits at depth 55; the drawing winds around it.
  let d = '';
  const ribbon = (x0, x1, amp, gap, turns, phase) => [-gap, 0, gap].map((g, k) => (k === 1 ? '' : poly(Array.from({ length: 61 }, (_, i) => {
    const t = i / 60;
    return [x0 + (x1 - x0) * t, 55 + amp * (1 - t * 0.35) * sin(phase + t * turns * 2 * PI) + g * sin(PI * Math.min(1, t * 1.02)) ** 0.5];
  }), false))).join('');
  // At the corner: a lotus drop on the diagonal, inside a big scalloped shell, with ribbons sweeping off it.
  d += 'M22 22C32 62 58 92 92 92C92 58 62 32 22 22Z' + 'M34 34C42 62 60 80 82 82C80 60 62 42 34 34Z' + 'M46 46C52 62 62 71 73 73C71 62 62 52 46 46Z';
  d += arc(92, 92, 26, -1.9, 2.4) + arc(92, 92, 33, -1.75, 2.2) + scallops(92, 92, 33, -1.75, 2.2, 13, 9) + spiral(92, 92, 17, -2.2, 1.35, 1, 0.12);
  d += spiral(22, 22, 8, 0.9, 1.1, 1, 0.2) + 'M30 20C56 2 84 14 102 28S140 58 164 48' + 'M46 24C72 12 92 26 108 38S146 68 172 56' + 'M62 32C84 26 98 40 114 50' + 'M34 14C60 -2 92 6 110 20S138 40 156 34';
  // A fan, a leaf and the waves between them.
  d += scallops(160, 74, 20, -0.3, 2.6, 7, 7) + arc(160, 74, 20, -0.3, 2.6) + spiral(160, 72, 12, 0.2, 1.4, 1, 0.12);
  d += ribbon(156, 356, 17, 6, 1.25, -0.4) + ribbon(172, 330, 27, 0, 1.25, 2.6);
  d += scallops(222, 40, 19, 2.9, 6.4, 8, 7) + arc(222, 40, 19, 2.9, 6.4) + spiral(222, 42, 11, 3.2, 1.4, 1, 0.1) + scallops(292, 72, 17, -0.2, 3.3, 7, 6) + arc(292, 72, 17, -0.2, 3.3) + spiral(292, 70, 9, 0, 1.3, 1, 0.1);
  for (let i = 0; i < 4; i++) d += `M${196 + i * 9} ${78 + i * 2}C${212 + i * 9} ${92 + i * 3} ${238 + i * 8} ${96 + i * 1} ${256 + i * 7} ${84 - i * 3}`;
  // The leaf at the end, then the curl the line runs into.
  d += 'M348 55C366 28 398 30 416 55C398 78 366 80 348 55Z' + 'M362 55C376 42 392 44 402 55' + 'M362 55C376 66 392 66 402 55' + 'M416 55C430 40 452 40 452 56C452 70 432 70 433 58C434 51 443 52 442 58' + 'M430 44C446 32 466 38 480 55';
  return { w: 480, h: 150, s: thin(d) + [[136, 24, 2.6], [250, 24, 2.4], [262, 100, 2.4], [340, 38, 2.2], [432, 80, 2.2]].map(([x, y, r]) => dot(x, y, r, 'none', 'stroke="#D3A336" stroke-width="2.2"')).join('') };
}
const flourishLine = () => ({ w: 40, h: 150, s: bar(53.75, 56.25, 40, '#D3A336') });

// ---- Violet vine
const violetLine = () => ({ w: 48, h: 100, s: path(poly(Array.from({ length: 97 }, (_, i) => [i * 0.5, 50 + 2.6 * sin((i / 96) * 8 * PI)]), false), 'fill="none" stroke="#C65FC2" stroke-width="3"') });
const tulip = (k = 1) => `<g transform="scale(${k})">` + path('M0 0C6 -3 9 -4 13 -3', 'fill="none" stroke="#2F6B6A" stroke-width="2"') + path('M9 -3C10 -13 20 -17 34 -13C29 -9 29 -7 32 -3C28 -2 28 0 31 5C20 8 11 5 9 -3Z', 'fill="#C77BDB" stroke="#6F2C8C" stroke-width="1.2" stroke-linejoin="round"') + path('M13 -4C20 -9 26 -9 31 -9M13 -2C20 -2 24 -2 29 -2', 'fill="none" stroke="#8E46A8" stroke-width="1"') + path('M15 -10C20 -12 24 -12 28 -11', 'stroke="#F0C6F6" stroke-width="1.6" fill="none" stroke-linecap="round"') + path('M7 -7C10 -6 13 -4 14 -2C12 1 9 2 6 1Z', 'fill="#2F7F86" stroke="#1E5558" stroke-width=".8"') + '</g>';
const green = (len, bend, c = '#8DB62B') => path(leaf(len, len * 0.24, bend), `fill="${c}" stroke="#3E6414" stroke-width="1.1"`) + path(`M2 0Q${len * 0.5} ${bend * 0.2} ${len * 0.9} ${bend * 0.9}`, 'fill="none" stroke="#3E6414" stroke-width=".8"');
function violetVine() {
  const L = 150;
  const y = (x) => 50 + 5 * sin((x / L) * 2 * PI);
  let s = path(poly(Array.from({ length: 76 }, (_, i) => [i * 2, y(i * 2)]), false), 'fill="none" stroke="#2F6B6A" stroke-width="2.4"');
  s += at(18, y(18), -48, 1, green(27, -4)) + at(30, y(30), 40, 1, green(25, 4, '#A6C93A')) + at(92, y(92), 48, 1, green(27, 4)) + at(104, y(104), -42, 1, green(25, -4, '#A6C93A')) + at(66, y(66), -30, 1, green(19, -3)) + at(138, y(138), 32, 1, green(19, 3));
  s += at(46, y(46), -40, 1, tulip(0.95)) + `<g transform="translate(120 ${n(y(120))}) rotate(40) scale(1 -1)">${tulip(0.95)}</g>`;
  for (const [x, yy] of [[10, 84], [58, 88], [84, 14], [100, 90], [140, 12], [20, 16]]) s += dot(x, yy, 1.5, '#C65FC2');
  return { w: L, h: 100, s: wrap(L, s) };
}
const violetBud = () => ({ w: 100, h: 100, s: at(50, 50, 0, 1, path('M-50 0C-30 3 -18 -2 -4 0', 'fill="none" stroke="#2F6B6A" stroke-width="2.4"') + at(-34, 1, -40, 1, green(22, -3)) + at(-26, 0, 38, 1, green(22, 3, '#A6C93A')) + `<g transform="translate(-5 4)">${tulip(1.15)}</g>`) });
const violetRoot = () => ({ w: 100, h: 100, s: at(50, 50, 0, 1, [-172, -140, -98, -60, 170].map((a, i) => at(0, 0, a, 1, green(38 - (i % 2) * 6, i % 2 ? 4 : -4, i % 2 ? '#A6C93A' : '#8DB62B'))).join('') + dot(0, 0, 3, '#2F6B6A')) });

// ---- Chains and suns
function chains() {
  const L = 44;
  const steel = `<linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F4F6FA"/><stop offset=".35" stop-color="#9AA3B2"/><stop offset=".7" stop-color="#5B6372"/><stop offset="1" stop-color="#C3CAD6"/></linearGradient>`;
  const ring = (x, y) => `<rect x="${x - 15}" y="${y - 9}" width="30" height="18" rx="9" fill="none" stroke="#2B303B" stroke-width="6.6"/><rect x="${x - 15}" y="${y - 9}" width="30" height="18" rx="9" fill="none" stroke="url(#c)" stroke-width="5"/>` + path(`M${x - 9} ${y - 10}H${x + 7}`, 'stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round"');
  const side = (x, y) => `<rect x="${x - 14}" y="${y - 3.4}" width="28" height="6.8" rx="3.4" fill="url(#c)" stroke="#2B303B" stroke-width="1"/>` + path(`M${x - 9} ${y - 1.4}H${x + 9}`, 'stroke="#FFFFFF" stroke-width="1.2" stroke-linecap="round"');
  return { w: L, h: 100, defs: steel, s: wrap(L, [27, 73].map((y) => ring(0, y) + side(22, y)).join('')) };
}
function sun() {
  const defs = `<radialGradient id="f" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="#FFE68A"/><stop offset=".65" stop-color="#F6BE2C"/><stop offset="1" stop-color="#C97F10"/></radialGradient><radialGradient id="r" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="50"><stop offset=".45" stop-color="#D88A12"/><stop offset=".75" stop-color="#F9CB3A"/><stop offset="1" stop-color="#FFE27A"/></radialGradient>`;
  let s = '';
  for (let i = 0; i < 12; i++) s += `<g transform="rotate(${i * 30 + 15})">${path('M20 -9C32 -11 40 -5 46 0C40 5 32 11 20 9Z', 'fill="#E29A18" stroke="#8A5208" stroke-width="1"')}</g>`;
  for (let i = 0; i < 12; i++) s += `<g transform="rotate(${i * 30})">${path('M20 -8C32 -10 42 -4 48.5 0C42 4 32 10 20 8Z', 'fill="url(#r)" stroke="#8A5208" stroke-width="1"')}${path('M28 0H42', 'stroke="#C97F10" stroke-width="1"')}</g>`;
  s += dot(0, 0, 25.5, '#8A5208') + dot(0, 0, 24.5, 'url(#f)');
  const line = (d, w = 1.5) => path(d, `fill="none" stroke="#8A4E08" stroke-width="${w}" stroke-linecap="round"`);
  for (const k of [-1, 1]) s += `<g transform="scale(${k} 1)">` + dot(14, 6, 5, '#F08A2C', 'opacity=".4"') + path('M4.5 -4C7 -8 13 -8 15.5 -4C12 -1.6 8 -1.6 4.5 -4Z', 'fill="#FFF8E2" stroke="#8A4E08" stroke-width="1"') + dot(10, -4.6, 2.1, '#6A3A06') + line('M3.6 -9C7 -13 13 -13 17 -8.5', 1.7) + '</g>';
  s += line('M-1.6 -6C-2 0 -4.6 3 -3 5C-1 6.4 2 6.2 3.2 4.6') + path('M-8 11C-4 8.6 -2 10 0 10.4C2 10 4 8.6 8 11C4 16.4 -4 16.4 -8 11Z', 'fill="#D7561E" stroke="#8A4E08" stroke-width=".9"') + line('M-7 11.2C-3 12 3 12 7 11.2', 1) + line('M-3 19H3', 1.2) + path('M-14 -14C-9 -20 2 -21 6 -20', 'stroke="#FFF6CF" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".8"');
  return { w: 100, h: 100, defs, s: `<g transform="translate(50 50)">${s}</g>` };
}

// ---- Surfaces. They repeat both ways: the noise is stitched and what crosses an edge is drawn on both sides.
const noise = (id, W, H, freq, oct, matrix, sd = 3) => `<filter id="${id}" x="0" y="0" width="${W}" height="${H}" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="${oct}" seed="${sd}" stitchTiles="stitch"/><feColorMatrix values="${matrix}"/></filter>`;
const full = (W, H, more) => `<rect width="${W}" height="${H}" ${more}/>`;
const wrap2 = (W, H, inner) => [-H, 0, H].map((y) => `<g transform="translate(0 ${y})">${wrap(W, inner)}</g>`).join('');
function mesh() {
  const [W, H, a, b] = [240, 240, 20, 20];
  const defs = noise('n1', W, H, 0.05, 4, '0 0 0 0 .24  0 0 0 0 .10  0 0 0 0 .05  3.4 0 0 0 -1.75') + noise('n2', W, H, 0.4, 3, '0 0 0 0 .62  0 0 0 0 .5  0 0 0 0 .44  0 2.6 0 0 -1.55', 9) + `<radialGradient id="sc" cx=".5" cy=".2" r=".85"><stop offset="0" stop-color="#2E2A2A"/><stop offset=".6" stop-color="#141212"/><stop offset="1" stop-color="#050404"/></radialGradient><linearGradient id="wr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E0B79A"/><stop offset=".5" stop-color="#A06B4C"/><stop offset="1" stop-color="#5A3626"/></linearGradient>`;
  let s = full(W, H, 'fill="#0B0909"');
  let scales = '';
  for (let r = 0; r <= W / b; r++) for (let c = 0; c < W / (2 * a); c++) scales += path(`M${c * 2 * a + (r % 2) * a - a} ${r * b - b}q${a} ${-b * 0.4} ${2 * a} 0q-1 ${b * 1.4} ${-a} ${b * 1.9}q${-a + 1} ${-b * 0.5} ${-a} ${-b * 1.9}Z`, `fill="url(#sc)" stroke="#000" stroke-width="1.4" opacity="${n(0.75 + rnd() * 0.25)}"`);
  s += wrap2(W, H, scales) + full(W, H, 'filter="url(#n1)"') + full(W, H, 'filter="url(#n2)" opacity=".5"');
  // Chain-link: each wire zigzags down, hooked round its neighbours.
  let wires = '';
  for (let c = 0; c < W / (2 * a); c++) for (let r = 0; r < H / (2 * b); r++) {
    const [x, y] = [c * 2 * a, r * 2 * b];
    for (const [d, o] of [[`M${x} ${y}L${x + a} ${y + b}`, 1], [`M${x + a} ${y + b}L${x} ${y + 2 * b}`, 0.62], [`M${x + 2 * a} ${y}L${x + a} ${y + b}`, 0.7], [`M${x + a} ${y + b}L${x + 2 * a} ${y + 2 * b}`, 0.95]]) {
      const glow = n(o * (0.25 + rnd() ** 1.6 * 0.75));
      wires += path(d, 'stroke="#000" stroke-width="5.4" stroke-linecap="round" transform="translate(1.4 2)" opacity=".7"') + path(d, 'stroke="#3B2218" stroke-width="3.8" stroke-linecap="round"') + path(d, `stroke="#A8714F" stroke-width="1.7" stroke-linecap="round" opacity="${glow}"`) + path(d, `stroke="#F3D3B8" stroke-width=".7" stroke-linecap="round" opacity="${n(glow * 0.8)}" stroke-dasharray="${n(4 + rnd() * 9)} ${n(1 + rnd() * 4)}"`);
    }
  }
  return { w: W, h: H, defs, s: s + wrap2(W, H, wires) };
}
function plates() {
  const [W, H, pw, ph] = [240, 240, 40, 48];
  const defs = noise('n1', W, H, 0.035, 4, '0 0 0 0 .05  0 0 0 0 .03  0 0 0 0 .02  4.2 0 0 0 -1.9') + noise('n2', W, H, 0.3, 3, '0 0 0 0 .95  0 0 0 0 .72  0 0 0 0 .5  0 2.2 0 0 -1.25', 5) + `<linearGradient id="p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8A5F40"/><stop offset=".5" stop-color="#553726"/><stop offset="1" stop-color="#2C1B13"/></linearGradient><filter id="gl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>`;
  let [under, over, seams] = ['', '', ''];
  for (let c = 0; c < W / pw; c++) for (let r = 0; r < H / ph; r++) {
    const [x, y] = [c * pw, r * ph + (c % 2) * (ph / 2)];
    const lit = rnd();
    under += `<rect x="${x}" y="${y}" width="${pw}" height="${ph}" fill="url(#p)"/><rect x="${x}" y="${y}" width="${pw}" height="${ph}" fill="${lit > 0.66 ? '#F0B47C' : '#000'}" opacity="${n(lit > 0.66 ? 0.28 : 0.62 - lit * 0.5)}"/>`;
    // Raised treads, alternately leaning.
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) {
      const lean = (i + j) % 2 ? 45 : -45;
      over += at(x + 5 + i * 10, y + 5 + j * 9.6, lean, 1, `<ellipse cx=".8" cy="1" rx="5" ry="1.9" fill="#0C0705" opacity=".75"/><ellipse rx="4.8" ry="1.5" fill="#6E4A33"/><ellipse cx="-.4" cy="-.5" rx="3.6" ry=".6" fill="#E8BE98" opacity="${n(0.5 + lit * 0.4)}"/>`);
    }
    seams += `M${x} ${y}H${x + pw}M${x} ${y}V${y + ph}`;
  }
  return { w: W, h: H, defs, s: wrap2(W, H, under) + wrap2(W, H, over) + full(W, H, 'filter="url(#n1)" opacity=".8"') + full(W, H, 'filter="url(#n2)" opacity=".35"') + wrap2(W, H, path(seams, 'stroke="#FF7A12" stroke-width="7" fill="none" opacity=".95" filter="url(#gl)"') + path(seams, 'stroke="#2A0F04" stroke-width="3.4" fill="none"') + path(seams, 'stroke="#FFA22A" stroke-width="2.2" fill="none"') + path(seams, 'stroke="#FFF0B4" stroke-width="1" fill="none"')) };
}
function paper() {
  const [W, H] = [400, 500];
  const defs = noise('n1', W, H, 0.012, 4, '0 0 0 0 .80  0 0 0 0 .66  0 0 0 0 .36  3 0 0 0 -1.35') + noise('n2', W, H, 0.5, 3, '0 0 0 0 .45  0 0 0 0 .38  0 0 0 0 .26  0 1.5 0 0 -.72', 5) + noise('n3', W, H, 0.09, 4, '0 0 0 0 .70  0 0 0 0 .52  0 0 0 0 .22  0 0 6 0 -3.7', 8) + `<filter id="rough" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="7"/><feGaussianBlur stdDeviation=".5"/></filter><radialGradient id="e" cx=".5" cy=".5" r=".72"><stop offset=".7" stop-color="#B98F45" stop-opacity="0"/><stop offset="1" stop-color="#A87B32" stop-opacity=".42"/></radialGradient>`;
  let s = full(W, H, 'fill="#F6F1E2"') + full(W, H, 'filter="url(#n1)" opacity=".55"') + full(W, H, 'fill="url(#e)"') + full(W, H, 'filter="url(#n2)" opacity=".5"') + full(W, H, 'filter="url(#n3)" opacity=".5"');
  // Creases, a coffee ring and a splash.
  for (const d of ['M0 38C120 30 260 44 400 34', 'M0 452C90 446 220 462 400 448', 'M30 0C36 160 24 330 34 500', 'M372 0C366 190 378 320 370 500']) s += path(d, 'stroke="#8C7A55" stroke-width="1" fill="none" opacity=".4"') + path(d, 'stroke="#FFFDF4" stroke-width="1.4" fill="none" opacity=".8" transform="translate(1.2 1.4)"');
  s += `<g filter="url(#rough)"><circle cx="118" cy="478" r="52" fill="#C89B4C" opacity=".2"/><circle cx="118" cy="478" r="52" fill="none" stroke="#A8762A" stroke-width="4.5" opacity=".5"/><circle cx="119" cy="477" r="47" fill="none" stroke="#B98A3E" stroke-width="1.6" opacity=".45"/><ellipse cx="330" cy="470" rx="46" ry="9" fill="#A8762A" opacity=".42"/><ellipse cx="16" cy="60" rx="24" ry="7" fill="#A8762A" opacity=".45"/><ellipse cx="386" cy="180" rx="12" ry="40" fill="#B98A3E" opacity=".3"/></g>`;
  return { w: W, h: H, defs, s };
}
function tape() {
  const [W, H] = [420, 84];
  const defs = noise('n1', W, H, '.012 .05', 3, '0 0 0 0 .62  0 0 0 0 .42  0 0 0 0 .16  2.4 0 0 0 -1.15') + `<linearGradient id="t" x1="0" y1="0" x2="1" y2=".25"><stop offset="0" stop-color="#DDB878"/><stop offset=".22" stop-color="#EBCF97"/><stop offset=".42" stop-color="#D9B26F"/><stop offset=".6" stop-color="#EFD8A6"/><stop offset=".8" stop-color="#DDB777"/><stop offset="1" stop-color="#E7C78C"/></linearGradient><filter id="sh" x="-5%" y="-20%" width="110%" height="150%"><feDropShadow dx="0" dy="2.5" stdDeviation="2.4" flood-color="#2A1A06" flood-opacity=".5"/></filter>`;
  const torn = (x, dir) => Array.from({ length: 19 }, (_, i) => [x + dir * (i % 2 ? 4 + rnd() * 6 : rnd() * 3), 8 + (i * 64) / 18]);
  const edge = poly([...torn(10, 1), ...torn(410, -1).reverse()]);
  const folds = 'M70 8L96 72M150 8C168 30 160 50 178 72M262 8L238 72M330 8C322 36 344 50 340 72M10 26C120 34 280 22 410 32';
  return { w: W, h: H, defs: defs + `<clipPath id="k"><path d="${edge}"/></clipPath>`, s: `<g opacity=".95"><g filter="url(#sh)">${path(edge, 'fill="url(#t)"')}</g><g clip-path="url(#k)">${full(W, H, 'filter="url(#n1)" opacity=".7"')}${path(folds, 'fill="none" stroke="#9C7430" stroke-width="1.3" opacity=".55"')}${path(folds, 'fill="none" stroke="#FFF3D2" stroke-width="1.6" opacity=".8" transform="translate(1.6 1)"')}</g></g>` };
}

// name: [drawing, pixels per unit]
const ART = {
  folk: [folkFlowers(), 3.2],
  'folk-stud': [{ w: 50, h: 50, s: `<g transform="translate(25 -8)">${flower('#7FC1DC', 0)}</g>` }, 5],
  'painted-yellow': [painted({ edge: '#C6B527', dark: '#5C5F73', ground: '#2A2B3A', light: '#F1EFE6', bloom: yellowBloom }), 3.2],
  'yellow-stud': [{ w: 40, h: 40, s: `<g transform="translate(20 -14)">${yellowBloom(0)}</g>` }, 5],
  'painted-red': [painted({ edge: '#DE2F20', dark: '#7C818C', ground: '#3A3E48', light: '#E9E8E3', bloom: redBloom }), 3.2],
  'red-stud': [{ w: 40, h: 40, s: `<g transform="translate(20 -14)">${redBloom(0)}</g>` }, 5],
  paisley: [paisley(), 3.2],
  'paisley-stud': [{ w: 40, h: 40, s: `<g transform="translate(20 20)">${dot(0, 0, 18, '#2F7A2B')}${Array.from({ length: 16 }, (_, i) => dot(...pt(0, 0, (i * PI) / 8, 14.5), 1.9, '#FFF9E8') + `<g transform="rotate(${22.5 * i})">${path('M8 0L12.6 0', 'stroke="#FFF9E8" stroke-width="1"')}</g>`).join('')}${dot(0, 0, 8.4, '#F6C21C')}${dot(0, 0, 6, '#E2571B')}${dot(0, 0, 3, '#C41A20')}</g>` }, 5],
  'gold-bar': [goldBar(), 3.2],
  'gold-corner': [goldCorner(), 3.2],
  'gold-crest': [goldCrest(), 3.2],
  'flourish-line': [flourishLine(), 3.2],
  'flourish-arm': [flourish(), 3.6],
  'violet-line': [violetLine(), 3.2],
  'violet-vine': [violetVine(), 3.2],
  'violet-bud': [violetBud(), 3.2],
  'violet-root': [violetRoot(), 3.2],
  chains: [chains(), 3.2],
  sun: [sun(), 3.6],
  mesh: [mesh(), 4],
  plates: [plates(), 4],
  paper: [paper(), 3],
  tape: [tape(), 3],
};

(async () => {
  const out = process.argv[2] ?? '.';
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  await Promise.all(Object.entries(ART).map(async ([name, [{ w, h, s, defs = '' }, k]]) => {
    const page = await browser.newPage({ viewport: { width: round(w * k), height: round(h * k) } });
    // Drawn at its real size inside, so the filters work in the drawing's own units.
    await page.setContent(`<style>*{margin:0}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${round(w * k)}" height="${round(h * k)}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><defs>${defs}</defs>${s}</svg>`);
    await page.screenshot({ path: `${out}/${name}.png`, omitBackground: true });
    await page.close();
  }));
  await browser.close();
})();
