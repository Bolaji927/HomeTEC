"""Step 2: makes the 1024 px surfaces. Scanned materials come from Poly Haven (CC0); patterned ones (terrazzo, butcher block, tile...) are computed here.
Each surface becomes  <name>_a.png (colour) and <name>_n.png (red/green = normal, blue = roughness).  Run with Blender's python."""
import numpy as np, os, json, OpenImageIO as oiio
HERE = os.path.dirname(os.path.abspath(__file__)); C = os.environ.get('CACHE', HERE + '/cache') + '/tex/'; OUT = os.environ.get('WORK', HERE + '/work') + '/tex/'; os.makedirs(OUT, exist_ok=True)
S = 1024; R = np.random.default_rng(7); INFO = {}
def rd(f): b = oiio.ImageBuf(f); a = b.get_pixels(oiio.FLOAT); return a[..., :3] if a.shape[2] >= 3 else np.repeat(a[..., :1], 3, 2)
def wr(f, a): a = np.clip(a, 0, 1).astype(np.float32); b = oiio.ImageBuf(oiio.ImageSpec(a.shape[1], a.shape[0], a.shape[2], oiio.UINT8)); b.set_pixels(oiio.ROI(), a); b.write(f)
lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((np.maximum(c, 0) + 0.055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - 0.055)
def save(name, ft, alb, nrm, rgh, tint=True):
    """alb is sRGB 0..1; INFO keeps its average so the page can shift it to any paint or stain colour"""
    if rgh is None: rgh = np.full(alb.shape[:2], 0.8)
    if nrm is None: nrm = np.dstack([np.full(alb.shape[:2], .5)] * 2)
    mean = lin(alb).reshape(-1, 3).mean(0); wr(OUT + name + '_a.png', alb); wr(OUT + name + '_n.png', np.dstack([nrm[..., 0], nrm[..., 1], rgh])); INFO[name] = dict(ft=ft, mean=mean.tolist(), rough=float(rgh.mean()), tint=tint)
def scan(name, src, ft=None, rot=False, gray=0.0, tint=True, contrast=1.0, nk=1.0, rough=1.0, even=0):
    """even: evens out blotches larger than this many pixels, for plain painted walls"""
    d = C + src + '/'; a = rd(d + 'diff.jpg'); n = rd(d + 'nor.jpg'); r = rd(d + 'arm.jpg')[..., 1] if os.path.exists(d + 'arm.jpg') else rd(d + 'rough.jpg')[..., 0]; w, h = ft
    if rot: a = np.rot90(a).copy(); r = np.rot90(r).copy(); n = np.rot90(n).copy(); nx, ny = n[..., 0].copy(), n[..., 1].copy(); n[..., 0], n[..., 1] = 1 - ny, nx; w, h = h, w
    L = lin(a); m = L.reshape(-1, 3).mean(0); g = (L @ [0.2126, 0.7152, 0.0722])[..., None]; L = L * (1 - gray) + g / g.mean() * m.mean() * gray; m = L.reshape(-1, 3).mean(0); L = m * np.maximum(L / m, 1e-3) ** contrast
    if even:
        for _ in range(2): L = L / np.maximum(blur(blur(L, even), even), 1e-4) * m
        r = r - blur(blur(r[..., None], even), even)[..., 0] + r.mean()
    n = (n - 0.5) * nk + 0.5; save(name, [w, h], srgb(L), n, r * rough, tint)
def noise(n, seed=0, oct=5, p=0.55, base=4, asp=1):
    """tileable value noise 0..1"""
    q = np.random.default_rng(seed + 100); o = np.zeros((n, n)); amp = 1
    for k in range(oct):
        fx, fy = base * 2 ** k, max(1, int(base * asp * 2 ** k))
        if max(fx, fy) > n // 2: break
        g = q.random((fy, fx)); X = np.arange(n) / n * fx; Y = np.arange(n) / n * fy; i, j = X.astype(int), Y.astype(int); u, v = X - i, Y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); i1, j1 = (i + 1) % fx, (j + 1) % fy
        a = g[j][:, i] * (1 - u) + g[j][:, i1] * u; b = g[j1][:, i] * (1 - u) + g[j1][:, i1] * u; o += amp * (a * (1 - v)[:, None] + b * v[:, None]); amp *= p
    return (o - o.min()) / (o.max() - o.min())
def normal(h, k): dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; l = 1 / np.sqrt(dx * dx + dy * dy + 1); return np.dstack([-dx * l * .5 + .5, dy * l * .5 + .5])
def blur(a, r):
    for ax in (0, 1):
        a = sum(np.roll(a, k, ax) for k in range(-r, r + 1)) / (2 * r + 1)
    return a
U, V = np.meshgrid((np.arange(S) + .5) / S, (np.arange(S) + .5) / S)

# ---------- scanned ----------
scan('wood', 'oak_veneer_01', [5, 5], rot=True, contrast=1.0); scan('pine', 'oak_veneer_03', [3.28, 3.28], contrast=1.35); scan('ply', 'plywood', [3, 3], contrast=.8); scan('osb', 'oriented_strand_board', [5, 5], tint=False)
scan('weave', 'rough_linen', [.9, .9], gray=1, contrast=1.6, nk=1.3); scan('paint', 'beige_wall_001', [3.2, 3.2], gray=.9, contrast=.3, nk=.7, even=40); scan('plastic', 'leather_white', [.5, .5], gray=1, contrast=.6, nk=.6)
scan('concrete', 'concrete_floor_worn_001', [8, 8], gray=.75, contrast=1.15, nk=.7); scan('asphalt', 'clean_asphalt', [6.5, 6.5], gray=.5, contrast=1.3); scan('aggregate', 'gravel_embedded_concrete', [5, 5], gray=.3, contrast=1.15); scan('slab', 'brushed_concrete', [8, 8], gray=.5, contrast=1.1)
scan('grass', 'leafy_grass', [6.5, 6.5], contrast=.8); scan('brick', 'red_brick_03', [4.4, 4.4], tint=False); scan('brickPaint', 'painted_worn_brick', [6.5, 6.5], gray=1, contrast=.85, nk=1.1); scan('block', 'concrete_block_wall', [6.6, 6.6], gray=.8, contrast=.8)
scan('soil', 'dirt', [3, 3], tint=False); scan('bark', 'bark_brown_02', [3, 3], gray=.6); scan('leather', 'brown_leather', [1.6, 1.6], gray=.7, contrast=.8); scan('plaster', 'plastered_wall', [6, 6], gray=.8, contrast=.55, nk=.6)

# ---------- butcher block and floor planks: strips cut from the real oak scan ----------
def strips(name, src, ft, rows, segs, gap, tone, rot, scale):
    a = lin(rd(C + src + '/diff.jpg')); n = rd(C + src + '/nor.jpg'); r = rd(C + src + '/arm.jpg')[..., 1]
    if rot: a, r = np.rot90(a), np.rot90(r); n = np.rot90(n); n = np.dstack([1 - n[..., 1], n[..., 0]])
    m = a.reshape(-1, 3).mean(0); H = a.shape[0]; A = np.zeros((S, S, 3)); NN = np.zeros((S, S, 2)); RR = np.zeros((S, S)); hg = np.zeros((S, S)); row = np.minimum((V * rows).astype(int), rows - 1)
    off = R.random(rows); q = (U + off[row]) % 1; seg = np.minimum((q * segs).astype(int), segs - 1); T = R.random((rows, segs)); ox = R.integers(0, H, (rows, segs)); oy = R.integers(0, H, (rows, segs)); t = T[row, seg]
    ix = ((U * S * scale[0]).astype(int) + ox[row, seg]) % H; iy = ((V * S * scale[1]).astype(int) + oy[row, seg]) % H; f = 1 + (t - .5) * tone; warm = (R.random((rows, segs))[row, seg] - .5) * tone * .35
    A = a[iy, ix] * f[..., None] * np.dstack([1 + warm, np.ones_like(warm), 1 - warm]); NN = n[iy, ix][..., :2]; RR = r[iy, ix]; fv = V * rows - row; fu = q * segs - seg; e = np.minimum(np.minimum(fv, 1 - fv) * ft[1] / rows, np.minimum(fu, 1 - fu) * ft[0] / segs); g = np.clip(e / gap, 0, 1); A *= (.55 + .45 * g)[..., None]
    nn = normal(g, .8); save(name, ft, srgb(A), NN + nn - .5, RR + (1 - g) * .2)
strips('butcher', 'oak_veneer_03', [6, 1.5], 12, 3, .004, .42, False, (1.5, .4)); strips('plank', 'oak_veneer_01', [8, 4], 8, 2, .008, .34, True, (2.4, 1.2))

# ---------- terrazzo: 9000 cut stone chips in a cream binder ----------
n = 9000; px, py = R.random(n), R.random(n); sz = .35 + R.random(n) ** 4 * 2.6; cols = lin(np.array([[.66, .63, .58], [.94, .92, .87], [.55, .53, .49], [.78, .73, .64], [.72, .70, .66], [.90, .87, .80], [.43, .47, .50], [.73, .54, .37], [.36, .50, .60], [.83, .80, .74]])); ci = R.choice(10, n, p=[.16, .17, .11, .13, .13, .12, .06, .045, .025, .05])
T = 2048; best = np.full((T, T), 9.); sec = np.full((T, T), 9.); idx = np.zeros((T, T), int); sh = R.random((n, 3)) * 6.28
for k in range(n):
    rr = int(sz[k] * 17) + 6; cx, cy = px[k] * T, py[k] * T; xs = np.arange(int(cx) - rr, int(cx) + rr + 1); ys = np.arange(int(cy) - rr, int(cy) + rr + 1); X, Y = np.meshgrid(xs - cx, ys - cy); c, s = np.cos(sh[k, 0]), np.sin(sh[k, 0]); x, y = X * c + Y * s, (Y * c - X * s) * (1.2 + sh[k, 1] / 6); a = np.arctan2(y, x)
    d = np.maximum.reduce([x * np.cos(q) + y * np.sin(q) for q in sh[k, 2] + np.array([0, 1.1, 2.3, 3.3, 4.4, 5.4])]) / (sz[k] * 9.); i = np.ix_(ys % T, xs % T); b = best[i]; m = d < b; ss = sec[i]; sec[i] = np.where(m, b, np.minimum(ss, d)); best[i] = np.where(m, d, b); idx[i] = np.where(m, k, idx[i])
chip = np.clip((1.0 - best) * 9, 0, 1) * np.clip((sec - best) * 14, 0, 1); mot = noise(T, 3, 7, .7, 8); base = lin(np.array([.845, .825, .78])) * (0.93 + .14 * noise(T, 5, 5, .5, 3))[..., None] * (0.94 + .12 * R.random((T, T)))[..., None]
col = cols[ci[idx]] * (0.82 + .36 * R.random(n))[idx][..., None] * (0.86 + .28 * mot)[..., None]; A = base * (1 - chip[..., None]) + col * chip[..., None]; A = A.reshape(S, 2, S, 2, 3).mean((1, 3)); h = chip.reshape(S, 2, S, 2).mean((1, 3)); save('terrazzo', [5, 5], srgb(A), normal(h, .05), .82 + .3 * noise(S, 9, 5, .6, 4) - .1 * h)

# ---------- patterned ----------
def tiles(nx, ny, bond, j, W, H):   # distance to the joint in feet, tile id
    y = V * ny; r = y.astype(int); x = U * nx + (r % 2) * bond; c = x.astype(int) % nx; fx, fy = x % 1, y % 1; return np.minimum(np.minimum(fx, 1 - fx) * W / nx, np.minimum(fy, 1 - fy) * H / ny), r * 57 + c
d, i = tiles(4, 8, .5, 0, 2, 2); t = R.random(999)[i]; g = np.clip((d - .006) / .004, 0, 1); p = np.clip((d - .006) / .03, 0, 1) ** .5; save('subway', [2, 2], np.dstack([.80 * (1 - g) + g * (.945 + .05 * t), .785 * (1 - g) + g * (.94 + .05 * t), .755 * (1 - g) + g * (.92 + .055 * t)]), normal(p * 3 + noise(S, 4, 3, .5, 10) * .5 + g * (U * (t - .5) + V * (R.random(999)[i] - .5)) * 6, 1.0), np.where(g > .5, .3 + .1 * t, 1.))
q = np.minimum(np.minimum(U, 1 - U), np.minimum(V, 1 - V)) * 2; n1 = noise(S, 6, 4, .8, 64); n2 = noise(S, 8, 3, .8, 26); pit = np.clip((n1 - .62) * 9, 0, 1) * (n2 > .42); grid = q < .038; edge = np.clip((q - .038) / .02, 0, 1); alb = np.where(grid, .95, (.925 - pit * .15) * (.78 + .22 * edge)); save('acoustic', [2, 2], np.dstack([alb, alb * .995, alb * .975]), normal(np.where(grid, 2.2, edge * 1.6 - pit * 1.4), 1.0), np.where(grid, .55, 1.))
a, b = (U * 12) % 1 - .5, (V * 12) % 1 - .5; h = np.clip((np.hypot(a, b) - .13) / .025, 0, 1); alb = .10 + .85 * h * (.97 + .03 * noise(S, 2)); save('peg', [1, 1], np.dstack([alb] * 3), normal(h * 3, 1), .5 + .5 * h)
n1 = noise(S, 11, 4, .8, 60); n2 = noise(S, 12, 4, .7, 24); t = (n1 * .6 + n2 * .4 - .5); save('cork', [1.6, 1.6], np.dstack([.70 + t * .55, .50 + t * .5, .31 + t * .4]), normal(n1 * 2 + n2 * 2, 1.2), None)
br = np.repeat(R.random((S, 32)), 32, 1); br = blur(np.where(True, br, 0), 0); br = (br + np.roll(br, 7, 1) + np.roll(br, 13, 1) + np.roll(br, 19, 1)) / 4; br = br * .6 + noise(S, 14, 2, .5, 6, 40) * .4; save('brushed', [1.2, 1.2], np.dstack([.90 + br * .1] * 3), normal(br, .35), .72 + .5 * (br - .3))
w = 40; x, y = U * w, V * w; o = ((x.astype(int) + y.astype(int)) % 2); hh = np.hypot((x % 1) - .5, (y % 1) - .5) < .34; save('mesh', [.7, .7], np.dstack([np.where(hh, .16, 1.)] * 3), normal(np.where(hh, 0., 1.5), 1), None)
v1 = noise(S, 21, 7, .6, 3); v2 = noise(S, 22, 7, .6, 2); vein = np.clip(1 - np.abs(v1 - .5) * 26, 0, 1) ** 1.5 * np.clip(v2 * 2 - .5, 0, 1); vein2 = np.clip(1 - np.abs(noise(S, 23, 7, .62, 4) - .5) * 40, 0, 1) * .5; cl = noise(S, 24, 6, .6, 3); k = np.clip(vein * .75 + vein2 * .5, 0, 1); save('quartz', [6, 6], np.dstack([.955 - k * .26 - cl * .035, .945 - k * .24 - cl * .035, .925 - k * .20 - cl * .03]), None, .75 + .3 * noise(S, 25))
m = noise(S, 31, 7, .75, 5); save('marmo', [3, 3], np.dstack([.62 + .36 * m] * 3), normal(m, .3), .7 + .4 * noise(S, 32))
f = noise(S, 41, 4, .85, 70); g2 = noise(S, 42, 4, .8, 40); save('fur', [1, 1], np.dstack([.62 + .36 * (f * .6 + g2 * .4)] * 3), normal(f * 3 + g2 * 2, 1.2), None)
# carpet tiles: tufted loops in quarter-turned 2 ft squares with a woven stripe
tx, ty = (U * 2).astype(int), (V * 2).astype(int); fu, fv = (U * 2) % 1, (V * 2) % 1; odd = (tx + ty) % 2; aa = np.where(odd, fu, fv); lp = 64; loops = np.abs(np.sin(aa * lp * np.pi)) ** .6 * (.6 + .4 * np.abs(np.sin(np.where(odd, fv, fu) * lp * 1.0 * np.pi + (aa * lp).astype(int) * 1.7))); rb = R.random((4, lp))[tx + ty * 2, np.minimum((aa * lp).astype(int), lp - 1)]; run = noise(S, 52, 3, .6, 8); sd = np.minimum(np.minimum(fu, 1 - fu), np.minimum(fv, 1 - fv)); hi = (rb > .72) & (run > .35)
t = (.50 + loops * .22 + R.random((S, S)) * .10 + hi * .17 + np.array([0, .05, .03, -.03])[tx + ty * 2]) * np.clip(sd / .004, .7, 1); save('carpet', [4, 4], np.dstack([t] * 3), normal(loops * 2.5 + R.random((S, S)) * .6, 1.0), None)
# corrugated cardboard: long pulp fibres with the flutes just showing through
fb = noise(S, 71, 5, .8, 10, 9) * .5 + noise(S, 72, 4, .8, 50, 1.5) * .3 + noise(S, 73, 3, .5, 3) * .2; fl = np.sin(U * 2 * np.pi * 60) * .5; t = .80 + (fb - .5) * .16 + fl * .012; save('card', [1.4, 1.4], np.dstack([t, t * .985, t * .955]), normal(fb * 1.5 + fl * .5, .7), .9 + .1 * fb)
# 1 in. hexagon mosaic
nx, ny = 12, 14; x, y = U * nx, V * ny; b0 = np.full((S, S), 9.); b1 = b0.copy(); ID = np.zeros((S, S), int)
for j in range(-1, 2):
    r0 = np.floor(y).astype(int) + j; o = (r0 % 2) * .5
    for i in range(-1, 2):
        c0 = np.floor(x - o).astype(int) + i; dx, dy = x - (c0 + .5 + o), (y - (r0 + .5)) * .866; D = np.hypot(dx, dy); m = D < b0; b1 = np.where(m, b0, np.minimum(b1, D)); ID = np.where(m, (c0 % nx) * 31 + (r0 % ny) * 7, ID); b0 = np.where(m, D, b0)
g = np.clip((b1 - b0 - .07) / .06, 0, 1); t = R.random(999)[ID]; alb = .60 * (1 - g) + g * (.90 + .09 * t); save('hex', [1, 1.0], np.dstack([alb, alb * .995, alb * .98]), normal(g ** .5 * 3, 1.), np.where(g > .5, .42, 1.))
json.dump(INFO, open(OUT + 'info.json', 'w'), indent=1); print(len(INFO), 'surfaces'); print({k: [round(x, 3) for x in v['mean']] for k, v in INFO.items()})
