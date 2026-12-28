"""Our own metal: a rusty tread plate and a wall of metal blocks, worked out as height maps with light on them. No photo is read.
Run: python metal.py <out dir>  -> tread.png and blocks.png"""
import sys
import numpy as np
from scipy.ndimage import gaussian_filter as blur
from PIL import Image
from draw import field, ss
N = 1800
Y, X = np.mgrid[0:N, 0:N].astype(float)
C = lambda *c: np.array(c, float) / 255
mix = lambda a, b, t: a + (b - a) * t[..., None]
def noise(seed, *sizes):
    """Rough at every scale, about -1..1."""
    return sum(field(N, N, s, seed + i) * .62 ** i for i, s in enumerate(sizes)) / sum(.62 ** i for i in range(len(sizes)))
def light(z, shine, gloss, L=(-.45, -.62, .64)):
    """How lit and how shiny each spot of a height map is, from the top left."""
    gy, gx = np.gradient(z); k = 1 / np.sqrt(gx * gx + gy * gy + 1); L = np.array(L) / np.linalg.norm(L); H = L + (0, 0, 1); H /= np.linalg.norm(H)
    return np.clip((-gx * L[0] - gy * L[1] + L[2]) * k, 0, 1), shine * np.clip((-gx * H[0] - gy * H[1] + H[2]) * k, 0, 1) ** gloss
def scratches(seed, count, long, wide=1.1):
    r = np.random.default_rng(seed); out = np.zeros((N, N))
    for _ in range(count):
        x, y, a, l = r.uniform(0, N), r.uniform(0, N), r.uniform(0, 3.15), long * r.uniform(.3, 1); bend = r.uniform(-.0012, .0012); s = r.uniform(.3, 1)
        x0, x1, y0, y1 = int(max(0, x - l)), int(min(N, x + l)), int(max(0, y - l)), int(min(N, y + l)); b = (slice(y0, y1), slice(x0, x1)); u = (X[b] - x) * np.cos(a) + (Y[b] - y) * np.sin(a); v = -(X[b] - x) * np.sin(a) + (Y[b] - y) * np.cos(a) + bend * u * u
        out[b] = np.maximum(out[b], s * np.exp(-(v / wide) ** 2) * ss(l, l * .5, np.abs(u)))
    return out
def save(c, name, contrast=1.):
    c = np.clip(c, 0, 1); d = np.hypot(X - N / 2, Y - N / 2) / (N * .72); c = c * (1 - .38 * ss(.45, 1.05, d))[..., None]
    Image.fromarray((np.clip((c - .5) * contrast + .5, 0, 1) * 255 + .5).astype(np.uint8)).save(name)

def tread():
    r = np.random.default_rng(4); p, q = (X + Y) / 2 ** .5 + 40, (Y - X) / 2 ** .5 + N
    # Under the treads: offcuts of plate laid slantwise, each cell cut one way or the other.
    G = 212; i, j = np.floor(p / G).astype(int), np.floor(q / G).astype(int); fp, fq = p - i * G, q - j * G; way = (i + j) % 2 == 0
    cuts = r.integers(2, 4, (40, 40))[i, j]; a = np.where(way, fp, fq); strip = np.minimum((a / G * cuts).astype(int), cuts - 1); w = G / cuts; e = np.minimum(np.minimum(a - strip * w, (strip + 1) * w - a), np.minimum(np.where(way, fq, fp), G - np.where(way, fq, fp)))
    e = e + .9 * noise(60, 9, 3); tone = r.uniform(-1, 1, (40, 40, 4))[i, j, strip]; lift = r.uniform(0, 2.4, (40, 40, 4))[i, j, strip]; seam = 1 - ss(.6, 3.4, e)
    rough = noise(1, 30, 12, 5, 2.2); big = noise(20, 95, 42, 18, 7); rust = ss(-.42, .75, .62 * big + .42 * rough + .30 * tone + .10); pit = ss(.75, 1.5, noise(30, 6, 2.6)); deep = ss(.35, 1.0, noise(40, 90, 34, 12))
    steel = mix(C(50, 57, 64), C(120, 126, 130), ss(-1.1, 1.3, noise(50, 60, 18, 5) + .7 * tone)); red = mix(C(92, 44, 22), C(190, 104, 50), ss(-.9, 1.1, noise(55, 34, 13, 5, 2))); red = mix(red, C(52, 28, 20), deep * .75)
    c = mix(steel, red, rust * .92); c = c * (1 - .5 * pit)[..., None]; sc = scratches(3, 620, 170, 1.0); c = c * (1 + .34 * tone + .12 * noise(90, 50, 9, 2.5))[..., None]; c = mix(c, C(214, 170, 128), sc * .5)
    z = lift + .95 * rough * (.5 + rust) + .30 * noise(33, 3, 1.5) * (.4 + rust) - 1.3 * pit * rust - 4.5 * seam - .8 * sc
    # The treads: rounded bars, leaning left and right in turn.
    bar = np.full((N, N), 1e3); far = np.full((N, N), 1e3); L, R, dx, dy = 80, 25, 264, 150
    for row in range(-1, N // dy + 3):
        for col in range(-1, N // dx + 3):
            s = 1 if row % 2 else -1; cx, cy = col * dx + (row % 4 // 2) * dx / 2 + r.uniform(-4, 4), row * dy + 40 + r.uniform(-4, 4); an = s * np.pi / 4 + r.uniform(-.03, .03); x0, x1, y0, y1 = [int(np.clip(v, 0, N)) for v in (cx - 160, cx + 160, cy - 160, cy + 160)]
            if x1 <= x0 or y1 <= y0: continue
            b = (slice(y0, y1), slice(x0, x1)); u = (X[b] - cx) * np.cos(an) + (Y[b] - cy) * np.sin(an); v = -(X[b] - cx) * np.sin(an) + (Y[b] - cy) * np.cos(an); d = np.hypot(np.maximum(np.abs(u) - L + 7, 0), np.maximum(np.abs(v) - R + 13, 0)); bar[b] = np.minimum(bar[b], d - 13)
    on = ss(1.2, -1.2, bar); h = np.clip(-bar / 13, 0, 1); dome = 15 * np.sqrt(np.clip(1 - (1 - h) ** 2, 0, 1)); worn = noise(70, 22, 8, 3)
    metal = mix(C(66, 62, 61), C(150, 142, 134), ss(-1, 1.2, worn)); metal = mix(metal, C(120, 66, 38), ss(.5, 1.3, noise(80, 60, 20, 6)) * .8); c = mix(c, metal, on)
    z = z * (1 - on) + on * (dome + .22 * worn); lit, spec = light(z, .30 + .95 * on, 26)
    shade = blur(on, 13); shade = np.roll(shade, (13, 9), (0, 1)) * (1 - on); close = blur(on, 5) * (1 - on); glow = .80 + .42 * np.exp(-(((X - N * .46) / 720) ** 2 + ((Y - N * .24) / 620) ** 2))
    c = c * (.16 + 1.18 * lit ** 1.5)[..., None] * (1 - .80 * shade - .45 * close)[..., None] * (1 - .72 * seam * (1 - on))[..., None] + (spec * (.35 + .65 * (1 - rust * (1 - on))))[..., None] * C(255, 238, 216)
    return c * glow[..., None]

def blocks():
    r = np.random.default_rng(12); K = 12; T = N / K; i, j = np.minimum((Y / T).astype(int), K - 1), np.minimum((X / T).astype(int), K - 1); pick = lambda lo, hi: r.uniform(lo, hi, (K, K))
    height = r.uniform(0, 1, (K, K)); wob = .8 * noise(5, 26, 9)
    gap = pick(.5, 3.5)[i, j]; fx, fy = X - (j + .5) * T, Y - (i + .5) * T; qx, qy = np.abs(fx) - T / 2 + gap + 9 + wob, np.abs(fy) - T / 2 + gap + 9 + wob; d = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - 9
    on = ss(1.3, -1.3, d); h = np.clip(-d / 11, 0, 1); bevel = 9 * np.sqrt(np.clip(1 - (1 - h) ** 2, 0, 1))
    # Copper, blue steel and nearly black iron, each block stained with some of the others.
    t = pick(0, 1); warm = np.where(t > .60, pick(.6, 1), np.where(t > .42, pick(.2, .55), pick(0, .14)))[i, j]; bright = (r.uniform(0, 1, (K, K)) ** 1.5 * .9 + .10)[i, j]; stain = noise(11, 80, 34, 13); rough = noise(21, 16, 7, 3); grit = noise(31, 3.2, 1.6); grainy = pick(.3, 1.7)[i, j]
    cool = mix(C(28, 35, 40), C(96, 124, 134), np.clip(bright * .75 + .20 * stain, 0, 1)); hot = mix(C(74, 36, 22), C(226, 156, 108), np.clip(bright * .85 + .20 * stain, 0, 1)); c = mix(cool, hot, np.clip(warm + .34 * ss(.1, 1.3, stain) - .22 * ss(.1, 1.3, -stain), 0, 1)); black = .8 * ss(.5, 1.7, noise(41, 60, 22, 8) + .25 * rough); c = c * (1 - .62 * black)[..., None]
    sc = scratches(8, 260, 90); c = mix(c, C(214, 190, 166), sc * .30)
    tilt = (pick(-.17, .17)[i, j] * fx + pick(-.17, .17)[i, j] * fy); z = on * (bevel + tilt + grainy * (.62 * rough + .24 * grit)) - .7 * sc; lit, spec = light(z, .62, 15, (-.30, -.70, .62))
    rim = np.exp(-((d + 4) / 2.6) ** 2) * np.clip(lit * 1.9 - 1.0, 0, 1)
    # A soft band of reflected light across each block, somewhere else on every one.
    an = pick(.4, 1.2)[i, j]; band = (fx * np.cos(an) + fy * np.sin(an)) / T - pick(-.45, .45)[i, j]; sheen = np.exp(-(band / .22) ** 2) * pick(.05, .5)[i, j] * (1 - .8 * black) * (1 + .22 * rough); hue = mix(C(196, 220, 230), C(255, 206, 164), warm)
    c = c * (.20 + 1.28 * lit ** 1.4)[..., None] * (.80 + .9 * sheen)[..., None] + (spec * (.25 + .75 * bright) * (1 - .6 * black) + .26 * sheen)[..., None] * hue + rim[..., None] * hue * .40
    # Set out from the lowest block to the highest: each is moved up by its height, over its own dark side and a shadow.
    out = np.zeros((N, N, 3)) + C(5, 5, 6); E = lambda a, b: slice(max(0, a), min(N, b))
    for h, a, b in sorted((height[a, b], a, b) for a in range(K) for b in range(K)):
        y0, y1, x0, x1 = int(a * T), int((a + 1) * T), int(b * T), int((b + 1) * T); up, left = int(26 * h), int(9 * h); face = c[y0:y1, x0:x1] * (.72 + .36 * h); cut = on[y0:y1, x0:x1]
        ys, xs = E(y0 - 10, y1 + 46), E(x0 - 14, x1 + 34); far = np.hypot(np.maximum(np.abs(X[ys, xs] - (x0 + x1) / 2 - 9 * h) - T / 2 + 4, 0), np.maximum(np.abs(Y[ys, xs] - (y0 + y1) / 2 - 12 * h) - T / 2 + 4, 0)); out[ys, xs] *= (1 - .88 * h ** .6 * np.exp(-(far / (5 + 15 * h)) ** 2))[..., None]
        for k in range(0, up + 1):
            dy, dx = k, int(left * k / max(1, up)); ya, xa = y0 - dy, x0 - dx; cy, cx = max(0, -ya), max(0, -xa); al = cut[cy:, cx:, None]; tone = face if k == up else np.broadcast_to(face[-34:-14].mean((0, 1)) * (.16 + .26 * k / max(1, up)), face.shape); t = out[max(0, ya):ya + face.shape[0], max(0, xa):xa + face.shape[1]]; t[:] = t * (1 - al) + tone[cy:, cx:] * al
    glow = .74 + .62 * np.exp(-(((X - N * .64) / 760) ** 2 + ((Y - N * .36) / 700) ** 2))
    return out * glow[..., None]

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    for name in sys.argv[2:] or ['tread', 'blocks']: save({'tread': tread, 'blocks': blocks}[name](), f'{out}/{name}.png', 1.06)
