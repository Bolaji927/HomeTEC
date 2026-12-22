"""Step 5: cleans the baked light: removes the last noise, fills the gaps round every piece, and packs the layers as AVIF pictures for the web page.
   python 5_finish_light.py [settings]"""
import sys, os, json, pickle, time, subprocess, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from oidn import denoise; from bp import WORK
import OpenImageIO as oi
S = pickle.load(open(WORK + '/scene.pkl', 'rb')); W, H = S['LW'], S['LH']; VAR = sys.argv[1] if len(sys.argv) > 1 else '012'; t0 = time.time()
# guide pictures: every piece gets its own flat colour, so the cleaner never mixes two pieces that only happen to be neighbours on the page
guide = np.zeros((H, W, 3), np.float32); own = np.full((H, W), -1, np.int32); rng = np.random.default_rng(1)
for i, (x, y, w, h) in enumerate(S['charts']): guide[y:y + h, x:x + w] = rng.random(3) * .8 + .1; own[y:y + h, x:x + w] = i
def shift(a, dy, dx, fill):
    b = np.full_like(a, fill); h, w = a.shape[:2]; b[max(dy, 0):h + min(dy, 0), max(dx, 0):w + min(dx, 0)] = a[max(-dy, 0):h + min(-dy, 0), max(-dx, 0):w + min(-dx, 0)]; return b
def grow(c, ok, n):
    for _ in range(n):
        s = np.zeros_like(c); k = np.zeros(ok.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)): m = shift(ok, dy, dx, False) & (shift(own, dy, dx, -2) == own); s += shift(c, dy, dx, 0) * m[..., None]; k += m
        f = ~ok & (k > 0); c[f] = s[f] / k[f][:, None]; ok = ok | f
    return c, ok
from concurrent.futures import ThreadPoolExecutor
def avif(png, crf):
    """full colour resolution: ordinary WebP blurs colour between texels, which showed up as blotches on plain walls"""
    out = png[:-3] + 'avif'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', png, '-vf', 'scale=out_color_matrix=bt709:out_range=pc,format=yuv444p', '-color_range', 'pc', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1', '-c:v', 'libaom-av1', '-still-picture', '1', '-crf', str(crf), '-b:v', '0', '-cpu-used', '4', '-row-mt', '1', '-tiles', '4x4', out], check=True); return os.path.getsize(out) // 1024
def even(d):
    """thin strips (siding boards, trim, shelf edges) have too few texels to clean in two directions: smooth them along their length"""
    k = np.exp(-np.arange(-6, 7) ** 2 / 14.); k /= k.sum()
    for x, y, w, h in S['charts']:
        if min(w, h) > 13 or max(w, h) < 16: continue
        a = d[y:y + h, x:x + w]; ax = 1 if w > h else 0; p = np.pad(a, [(6, 6) if i == ax else (0, 0) for i in range(3)], 'edge'); a[:] = sum(np.take(p, range(i, i + a.shape[ax]), ax) * k[i] for i in range(13))
    return d
def one(v, l):
    a = np.load(f'{WORK}/lm_{v}{l}.npy').astype(np.float32); ok = a[..., 3] > .5; c = np.nan_to_num(a[..., :3])
    # texels partly hidden inside another part come out too dark: scale them back up by the part that is open, and refill the ones that are mostly hidden from beside
    b = np.maximum(np.fromfile(f'{WORK}/buried{v}.u8', np.uint8).reshape(H, W).astype(np.float32) - 1, 0) / 36; c = c / np.maximum(1 - b, .3)[..., None]; keep = c.copy(); had = ok.copy(); ok = ok & (b < .6); c[~ok] = 0; c, ok = grow(c, ok, 10); lost = had & ~ok; c[lost] = keep[lost]; ok |= lost
    c = np.minimum(c, 60); c[~ok] = 0; d = denoise(c, guide); return even(np.maximum(d, 0))
res = {}
for v in VAR:
    for l in range(4): res[v, l] = one(v, l); print('cleaned', v, l, f'{time.time() - t0:.0f}s', flush=True)
scale = json.load(open(WORK + '/lm.json'))['scale'] if '0' not in VAR and os.path.exists(WORK + '/lm.json') else None
if not scale: scale = [float(np.percentile(np.max(np.stack([res[v, l].max(-1) for v in VAR if v == '0' or '0' not in VAR]), 0)[own >= 0], 99.9)) for l in range(4)]; scale[0] = min(scale[0], 1.8)   # right beside a lamp everything is white anyway
for (v, l), d in res.items():
    q = np.sqrt(np.clip(d / scale[l], 0, 1)); p = f'{WORK}/lm_{v}{l}.png'
    if v != '0': q = q.reshape(H // 2, 2, W // 2, 2, 3).mean((1, 3))      # the emptier settings are rarely used: half size
    o = oi.ImageOutput.create(p); o.open(p, oi.ImageSpec(q.shape[1], q.shape[0], 3, 'uint8')); o.write_image(np.ascontiguousarray(q.astype(np.float32))); o.close(); print(p, avif(p, 3 if v == '0' and l == 0 else 6), 'kB', flush=True)
# ---------- the light volume for things that move: 20 height slices laid out as 5 x 4 tiles ----------
NX, NY, NZ, L = 256, 20, 136, 4; K = L * 6 + 1; vol = {}
def webp(p, a, q): b = oi.ImageOutput.create(p + '.png'); b.open(p + '.png', oi.ImageSpec(a.shape[1], a.shape[0], 3, 'uint8')); b.write_image(np.ascontiguousarray(np.clip(a, 0, 1).astype(np.float32))); b.close(); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p + '.png', '-c:v', 'libwebp', '-lossless', '1', p + '.webp'], check=True) if q is None else avif(p + '.png', q)
sheet = lambda a: np.concatenate([np.concatenate([a[:, r * 5 + c] for c in range(5)], 1) for r in range(4)], 0)   # z, y, x -> picture
keep = np.zeros((NZ, NX), bool); X, Z = np.meshgrid(-12 + (np.arange(NX) + .5) / 2, (np.arange(NZ) + .5) / 2)
for a, b, c, d in ((29.9, 1.5, 82.4, 20.1), (25.08, 11.97, 28.69, 19.63), (89.09, 12.11, 92.71, 19.76)): keep |= (X > a) & (X < c) & (Z > b) & (Z < d)
for v in VAR:
    if not os.path.exists(f'{WORK}/vol{v}.f32'): continue
    d = np.fromfile(f'{WORK}/vol{v}.f32', np.float32).reshape(NZ, NY, NX, K).copy(); d[:, 16:][~np.broadcast_to(keep[:, None], (NZ, NY - 16, NX)), -1] = 0; webp(f'{WORK}/vol_{v}_ok', np.repeat(sheet(d[..., -1:]) > 0, 3, 2), None)   # nothing but stray daylight above the hung ceilings
    ok = d[..., -1] > 0; c = d[..., :-1]; c[~ok] = 0
    for _ in range(4):   # spread good values into solid cells, so blending near a wall never reaches into darkness
        s = np.zeros_like(c); k = np.zeros(ok.shape, np.float32)
        for ax in range(3):
            for sh in (1, -1): m = np.roll(ok, sh, ax); e = [slice(None)] * 3; e[ax] = 0 if sh == 1 else -1; m[tuple(e)] = False; s += np.roll(c, sh, ax) * m[..., None]; k += m
        f = ~ok & (k > 0); c[f] = s[f] / k[f][:, None]; ok |= f
    vol[v] = c
if vol:
    ref = vol.get('0', next(iter(vol.values()))); vs = json.load(open(WORK + '/lm.json')).get('vol') if '0' not in vol and os.path.exists(WORK + '/lm.json') else [float(np.percentile(ref[..., l * 6:l * 6 + 3].max(-1), 99.9)) * 1.05 for l in range(L)]
    for v, c in vol.items():
        for l in range(L): webp(f'{WORK}/vol_{v}{l}', sheet(np.sqrt(np.maximum(c[..., l * 6:l * 6 + 3], 0) / vs[l])), 5); webp(f'{WORK}/dir_{v}{l}', sheet(c[..., l * 6 + 3:l * 6 + 6] * .5 + .5), 10)
else: vs = None
json.dump(dict(scale=scale, vol=vs, w=W, h=H), open(WORK + '/lm.json', 'w')); print('brightest', [round(s, 3) for s in scale])
