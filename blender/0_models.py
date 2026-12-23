"""Step 0: the furniture, plants and tools. Hand-modelled pieces are built with shapes.py, scanned ones come from scans.py. Writes work/assets.pkl and the shared picture sheet.
   blender -b --factory-startup -P 0_models.py"""
import bpy, sys, os, pickle, math, time, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shapes import *; import scans as SC, folding; from bp import WORK
t0 = time.time(); raws = {n: SC.load(n) for n in SC.SCANS}; folding.ask(SC.SHEET); SC.SHEET.lay(); os.makedirs(WORK + '/tex', exist_ok=True); SC.SHEET.paint(WORK + '/tex/atlas'); scan = SC.finish(raws); print(f'scans ready {time.time() - t0:.0f}s')
bpy.ops.wm.read_factory_settings(use_empty=True); A = {}; FLAT = {}; sin, cos = math.sin, math.cos
OAK = dict(c=0xc79d6a, surf='wood', r=.5); WAL = dict(c=0x7f5639, surf='wood', r=.45); BLK = dict(c=0x212427, r=.42, m=.65); GRA = dict(c=0x3c4146, r=.45, m=.4); PLA = dict(c=0x222527, surf='plastic', r=.55); RUB = dict(c=0x1a1b1c, r=.85); CHR = dict(c=0xe3e6e8, r=.1, m=1.); ALU = dict(c=0xc3c7ca, r=.3, m=.9); BRA = dict(c=0xc79e4d, r=.26, m=.95); PAP = dict(c=0xf6f4ed, r=.92); SOIL = dict(c=0x3d2e24, surf='soil', r=1.); LEA = dict(c=0x95603a, surf='leather', r=.62); CER = dict(c=0xe8e4d8, r=.3)
fab = lambda c: dict(c=c, surf='weave', r=1., ns=1.2)
def done(name, k, floor=True, **q): A[name] = shade(merge(k.parts), floor, **q); print(f"{name:12s} {sum(len(a['t']) for a in A[name]):6d} triangles  {time.time() - t0:.0f}s", flush=True)

# ---------- shared rolling base ----------
def caster(k):   # twin wheels under a hood, origin on the floor
    for x in (-.052, .052): k.at(x, .1, 0, rz=PI / 2).lathe([(0, -.036), (.05, -.036), (.088, -.036), (.1, -.024), (.1, .024), (.088, .036), (.05, .036), (0, .036)], RUB, 20)
    for x in (-.09, .09): k.at(x, .1, 0, rz=PI / 2).lathe([(0, -.006), (.045, -.006), (.045, .006), (0, .006)], GRA, 14)
    k.sheet(lambda u, v: ((u - .5) * .09, .1 + sin(v * PI * .95 + .1) * .118, -cos(v * PI * .95 + .1) * .118), 2, 10, PLA, thick=.012); k.lathe([(0, .19), (.035, .19), (.035, .27), (0, .27)], GRA, 12)
def base(k, m, hub=PLA):
    for i in range(5):
        a = i / 5 * 2 * PI + .3; q = k.at(ry=-a); q.tube([(.08, .43, 0), (.35, .42, 0), (.7, .35, 0), (.98, .275, 0)], lambda t: (.062 - .03 * t, .078 - .034 * t), m, seg=12, smooth=6, up=(0, 1, 0)); caster(q.at(.97, 0, 0, ry=.6 + i * 1.3))
    k.lathe([(0, .33), (.12, .33), (.135, .36), (.135, .46), (.1, .5), (.085, .52), (.085, .98), (.075, 1.0), (0, 1.0)], hub, 28); k.lathe([(0, .98), (.05, .98), (.05, 1.3), (0, 1.3)], CHR, 18)

# ---------- task chair: mesh back in a frame, waterfall seat, adjustable arms ----------
k = Kit(); base(k, PLA); k.box(-.33, 1.24, -.42, .33, 1.38, .42, GRA, .05, 3); k.tube([(.3, 1.31, -.12), (.62, 1.3, -.12)], .02, PLA, 8, 1); k.cushion(.64, 1.3, -.12, .16, .06, .09, PLA, .028, 0, 4, 0)
def wf(p): z = p[2]; f = max(0, -z / .8); return V([p[0] * (1 - .06 * f), p[1] - .10 * f ** 3 + .05 * max(0, z / .8) ** 2 + .035 * (p[0] / .82) ** 2, z])
k.sheet(lambda u, v: wf(V([(u - .5) * 1.62 * (1 - .06 * abs(2 * v - 1) ** 6), -.15, (v - .5) * 1.5])) + V([0, 1.6, -.02]), 8, 8, PLA, thick=.05, sub=1); k.cushion(0, 1.6, -.02, 1.66, .27, 1.6, fab(0x2f4b67), .125, .035, 12, .014, 1, fab(0x2f4b67), .05, wf, slot='fab')
def bk(u, v): X = (u - .5) * 2; w = .8 - .13 * v ** 4 - .13 * (1 - v) ** 3; return V([X * w, 1.93 + v * 2.05, .74 - .2 * sin(v * 2.5 + .15) + v * .44 - X * X * .15])
k.sheet(bk, 12, 16, dict(c=0x353a41, surf='mesh', r=.85, two=True), angle=180); rim = [bk(0, i / 8) for i in range(9)] + [bk(i / 6, 1) for i in range(1, 6)] + [bk(1, 1 - i / 8) for i in range(9)] + [bk(1 - i / 6, 0) for i in range(1, 6)]; k.tube(rim, (lambda t: (.034, .044)), PLA, 10, 3, closed=True, angle=180)
k.tube([(0, 1.3, .3), (0, 1.33, .72), (0, 1.6, .93), (0, 2.3, .9), (0, 3.0, .97)], lambda t: (.045, .13 - .06 * t), GRA, 14, 6, up=(0, 0, 1)); k.tube([bk(.04, .36) + [0, 0, .02], (-.36, 2.72, .86), (0, 2.7, .93), (.36, 2.72, .86), bk(.96, .36) + [0, 0, .02]], .035, GRA, 10, 5); k.at(0, 2.5, .69, rx=PI / 2).cushion(0, 0, 0, 1.06, .1, .34, PLA, .045, .01, 6, 0)
for s in (-1, 1): k.tube([(s * .3, 1.32, .1), (s * .8, 1.32, .1), (s * .95, 1.42, .1), (s * .95, 1.8, .08)], (lambda t: (.045, .07)), GRA, 12, 5); k.box(s * .95 - .05, 1.7, 0, s * .95 + .05, 2.2, .16, PLA, .03, 2); k.cushion(s * .95, 2.25, -.03, .3, .1, .9, PLA, .045, .008, 6, 0)
done('task', k)

# ---------- meeting chair: ribbed leather sling in a polished frame ----------
k = Kit(); base(k, ALU, ALU); prof = cat([(0, 1.47, -.84), (0, 1.60, -.76), (0, 1.63, -.45), (0, 1.57, .05), (0, 1.6, .45), (0, 1.76, .68), (0, 2.15, .8), (0, 2.7, .84), (0, 3.25, .97), (0, 3.7, 1.14), (0, 3.86, 1.22)], 10); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))]; T = np.gradient(prof, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); Nn = np.c_[T[:, 0], T[:, 2], -T[:, 1]] * 1.0
def on(t): s = t * L[-1]; return V([np.interp(s, L, prof[:, i]) for i in range(3)]), V([np.interp(s, L, Nn[:, i]) for i in range(3)])
NR = 15
def rib(u, v): p, n = on(v); X = (u - .5) * 2; q = abs(sin(v * NR * PI)) ** .55; e = 1 - abs(X) ** 8; return p + n * (.035 + .075 * q * e + .008 * noise.noise(Vector((X * 3, v * 22, 1)))) + V([X * .73, 0, 0])
k.sheet(rib, 14, NR * 7, LEA, angle=60, flip=True); k.sheet(lambda u, v: on(v)[0] - on(v)[1] * .012 + V([(u - .5) * 1.46, 0, 0]), 4, 60, LEA, angle=180)
for s in (-1, 1):
    k.sheet(lambda u, v: rib(0 if s < 0 else 1, v) * (1 - u) + (on(v)[0] - on(v)[1] * .012 + V([s * .73, 0, 0])) * u, 1, 60, LEA, flip=s < 0, angle=180); k.tube([on(i / 24)[0] + V([s * .765, 0, 0]) + on(i / 24)[1] * .01 for i in range(25)], (lambda t: (.05, .024)), ALU, 12, 3, up=(0, 1, 0))
    k.tube([(s * .77, 1.6, -.42), (s * .93, 1.72, -.5), (s * .95, 2.15, -.44), (s * .95, 2.3, -.1), (s * .95, 2.32, .3), (s * .93, 2.24, .62), (s * .8, 2.1, .78)], (lambda t: (.022, .045)), ALU, 12, 7, up=(s, 0, 0)); k.cushion(s * .95, 2.37, .06, .2, .1, .84, LEA, .045, .012, 6, .004, 3)
for y, z in ((1.5, -.3), (1.49, .32)): k.tube([(-.76, y, z), (.76, y, z)], (lambda t: (.02, .05)), ALU, 10, 1)
k.box(-.3, 1.24, -.38, .3, 1.47, .4, ALU, .06, 3); done('meet', k)

# ---------- cafe chair: upholstered bucket on turned oak legs ----------
k = Kit(); sp = cat([(0, 1.5, -.74), (0, 1.53, -.6), (0, 1.5, -.1), (0, 1.52, .32), (0, 1.72, .52), (0, 2.15, .62), (0, 2.6, .74), (0, 2.82, .83)], 10); Ls = np.r_[0, np.cumsum(np.linalg.norm(np.diff(sp, axis=0), axis=1))]
def bucket(u, v):
    p = V([np.interp(v * Ls[-1], Ls, sp[:, i]) for i in range(3)]); X = (u - .5) * 2; b = np.clip((v - .42) / .3, 0, 1); b = b * b * (3 - 2 * b); top = max(0, v - .82) / .18; w = .76 - .05 * (1 - v) ** 2 * (1 - b) - .16 * top ** 2.2 - .06 * max(0, .12 - v) / .12; c = abs(X) ** 2.6; return p + V([X * w, c * (.13 * (1 - b) + .02), -c * b * (.30 - .1 * top)])
k.sheet(bucket, 10, 16, dict(c=0x7c9381, surf='weave', r=1., ns=1.), slot='fab', thick=.085, off=0, sub=1, angle=180); edge = [bucket(0, i / 14) for i in range(15)] + [bucket(i / 8, 1) for i in range(1, 8)] + [bucket(1, 1 - i / 14) for i in range(15)] + [bucket(1 - i / 8, 0) for i in range(1, 8)]
k.cushion(0, 1.585, -.1, 1.16, .13, 1.08, fab(0xe2d8c6), .06, .022, 9, .01, 2, fab(0xcfc4b0))
for a, b in ((-1, -1), (1, -1), (-1, 1), (1, 1)): z0, z1 = (-.42, -.68) if b < 0 else (.3, .62); k.tube([(a * .36, 1.47, z0), (a * .48, .75, (z0 + z1) / 2 + .01), (a * .6, .0, z1)], lambda t: .062 - .03 * t ** 1.3, OAK, 14, 5); k.at(a * .36, 1.4, z0).lathe([(0, 0), (.075, 0), (.08, .03), (.08, .07), (0, .07)], BLK, 16)
for z in (-.4, .28): k.tube([(-.38, 1.41, z), (.38, 1.41, z)], .03, BLK, 8, 1)
k.tube([(0, 1.41, -.4), (0, 1.41, .28)], .03, BLK, 8, 1); done('cafe', k)

# ---------- guest chair: solid oak frame, loose cushions ----------
k = Kit()
for s in (-1, 1):
    k.tube([(s * .74, 0, -.7), (s * .73, 1.2, -.64), (s * .72, 2.16, -.62)], lambda t: (.045 + .022 * t, .04 + .02 * t), OAK, 14, 5, up=(0, 0, 1)); k.tube([(s * .72, 0, .84), (s * .71, 1.2, .62), (s * .69, 2.1, .62), (s * .66, 3.0, .86)], lambda t: (.045 + .03 * math.sin(t * PI), .04 + .015 * math.sin(t * PI)), OAK, 14, 6, up=(0, 0, 1))
    k.tube([(s * .72, 2.17, -.84), (s * .74, 2.2, -.6), (s * .75, 2.18, 0), (s * .71, 2.2, .62)], lambda t: (.035, .12 - .05 * t + (-.05 if t < .02 else 0)), OAK, 14, 7, up=(0, 1, 0)); k.box(s * .71 - .035, 1.22, -.62, s * .71 + .035, 1.42, .64, OAK, .02)
for z in (-.62, .6): k.box(-.7, 1.24, z - .035, .7, 1.42, z + .035, OAK, .02)
for y in (2.35, 2.62, 2.9): z = .7 + (y - 2.1) * .27; k.tube([(-.67, y, z), (0, y, z + .06), (.67, y, z)], lambda t: (.075, .025), OAK, 12, 6, up=(0, 1, 0))
k.cushion(0, 1.55, -.03, 1.36, .3, 1.36, fab(0xd39836), .12, .05, 11, .016, 4, fab(0xd39836), .03, slot='fab'); k.at(0, 2.33, .56, rx=PI / 2 + .2).cushion(0, 0, 0, 1.34, .3, 1.18, fab(0xd39836), .12, .06, 11, .016, 5, fab(0xd39836), slot='fab'); done('guest', k)

# ---------- sofa: 5.4 ft wide, back against the wall ----------
k = Kit(); W, SG, SD = 5.4, fab(0x7e9a86), fab(0x637e6c); D = 2.08; Q = lambda *a, **q: k.cushion(*a, **{**dict(piping=SG, r=.13, puff=.05, n=13, wr=.022), **q})
for x in (-W / 2 + .35, W / 2 - .35):
    for z in (.3, D - .25): k.at(x, 0, z).lathe([(0, 0), (.05, 0), (.055, .02), (.09, .5), (0, .5)], OAK, 16)
k.box(-W / 2 + .1, .46, .1, W / 2 - .1, .9, D - .06, SG, .07, 3); k.cushion(0, 1.45, .2, W - .3, 1.75, .36, SG, .14, .02, 12, .012, 7)
for i, x in enumerate((-1, 1)): c = x * (W - 1.16) / 4; Q(c, 1.1, 1.14, (W - 1.16) / 2 - .02, .5, D - .34, SG, seed=11 + i, dish=.03); k.at(c, 1.96, .55, rx=PI / 2 - .2).cushion(0, 0, 0, (W - 1.16) / 2 - .04, .56, 1.24, SG, .22, .1, 13, .03, 17 + i, SG)
for s in (-1, 1): k.at(s * (W / 2 - .29), 1.3, D / 2 + .02, rz=PI / 2).cushion(0, 0, 0, 1.36, .52, D - .08, SG, .16, .03, 12, .016, 21 + s, SG)
k.at(-W / 2 + 1.15, 1.98, .98, rx=PI / 2 - .35, ry=.18).cushion(0, 0, 0, 1.3, .44, 1.3, fab(0xd39836), .2, .13, 13, .03, 31, fab(0xb97f24)); k.at(W / 2 - 1.12, 1.95, .98, rx=PI / 2 - .38, ry=-.22).cushion(0, 0, 0, 1.22, .42, 1.22, SD, .19, .13, 13, .03, 35, SD); k.at(W / 2 - 1.75, 1.8, 1.12, rx=PI / 2 - .5, ry=.1).cushion(0, 0, 0, 1.0, .36, .7, fab(0xe2d8c6), .16, .1, 12, .03, 37, fab(0xc9bda6)); done('sofa', k)

# ---------- desk things ----------
def mug(k, coffee=True):
    k.lathe([(0, .008), (.09, .008), (.1, 0), (.112, .004), (.124, .03), (.13, .1), (.13, .31), (.127, .322), (.12, .322), (.116, .31), (.116, .05), (.1, .035), (0, .035)], CER, 36, slot='body', angle=70); k.tube([(.122, .27, 0), (.18, .282, 0), (.222, .25, 0), (.225, .17, 0), (.19, .095, 0), (.122, .07, 0)], (lambda t: (.026, .017)), CER, 10, 6, up=(0, 0, 1), slot='body', angle=180)
    if coffee: k.lathe([(.117, .245), (0, .245)], dict(c=0x2a170d, r=.08), 24)
k = Kit(); mug(k); done('mug', k, rays=20)
k = Kit(); k.lathe([(0, .0), (.118, 0), (.125, .01), (.125, .33), (.118, .34), (.108, .34), (.106, .02), (0, .02)], WAL, 28)
for i, (c, x, z, h) in enumerate(((0xe0590c, .06, .03, .6), (0xe8b32a, -.05, .05, .64), (0x1f3f63, .02, -.06, .57), (0x17191c, -.06, -.03, .59), (0x4f8a3c, .03, .06, .54))):
    d = V([x, 0, z]); a, b = d * .7 + [0, .03, 0], d * 1.25 + [0, h, 0]; k.tube([a, b], .017, dict(c=c, r=.4), 6, 1, angle=30); e = (b - a) / np.linalg.norm(b - a); k.tube([b, b + e * .05], lambda t: .016 * (1 - t * .85), dict(c=0xe2c28d if i < 3 else c, r=.6), 6, 1)
done('pencup', k, rays=20)
KEYS = [[1, .5, 1, 1, 1, 1, .4, 1, 1, 1, 1, .4, 1, 1, 1, 1], [1] * 13 + [2, 1], [1.5] + [1] * 12 + [1.5, 1], [1.75] + [1] * 11 + [2.25, 1], [2.25] + [1] * 10 + [1.75, 1, 1], [1.25, 1.25, 1.25, 6.25, 1, 1, 1, 1, 1, 1]]
def keys(k, x0, x1, z0, z1, y, h, mats, gap=.12):
    U = 16; pz = (z1 - z0) / len(KEYS); px = (x1 - x0) / U; vs, F, UV, col = [], [], [], []
    for r, row in enumerate(KEYS):
        x = x0
        for c, w in enumerate(row):
            if r == 0 and w in (.5, .4): x += w * px; continue
            w = min(w * px, x1 - x); g = gap * px / 2; a, b, c0, d = x + g, x + w - g, z0 + r * pz + g, z0 + (r + 1) * pz - g; e = px * .1; i = len(vs); m = 1 if (r, c) == (0, 0) or (r == 3 and c == 12) else 2 if r == 0 or c == 0 or (w > 1.2 * px and not (r == 5 and c == 3)) else 0
            vs += [(a, y, c0), (b, y, c0), (b, y, d), (a, y, d), (a + e, y + h, c0 + e), (b - e, y + h, c0 + e), (b - e, y + h, d - e), (a + e, y + h, d - e)]
            for f in ((4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)): F.append([i + q for q in f]); UV.append([(0, 0)] * 4); col.append(m)
            x += w
    for m, mt in enumerate(mats): ix = [i for i, q in enumerate(col) if q == m]; k._mesh(vs, [F[i] for i in ix], [UV[i] for i in ix], mt, angle=20)
k = Kit(); k.box(-1.35, 0, -.5, 1.35, .014, .53, dict(c=0x3c4650, surf='weave', r=.95), .006, 1); k.box(-.72, .014, -.24, .74, .05, .27, dict(c=0x4a4f55, r=.35, m=.6), .016, 2); keys(k, -.69, .71, -.21, .24, .05, .02, [dict(c=0xe4e6e6, r=.5), dict(c=0xe0590c, r=.5), dict(c=0x8f979d, r=.5)])
k.cushion(1.02, .055, .05, .2, .11, .36, dict(c=0x2a2d30, r=.4), .053, .012, 8, 0, shape=lambda p: V([p[0] * (1 - .12 * max(0, -p[2] / .18)), p[1] + .02 * p[2] / .18 if p[1] > 0 else p[1], p[2]])); k.at(1.02, .105, -.06, rz=PI / 2).lathe([(0, -.012), (.022, -.012), (.022, .012), (0, .012)], RUB, 12)
k.box(-1.72, 0, .0, -1.46, .028, .54, dict(c=0x15171a, r=.3, m=.4), .02, 3); k.box(-1.708, .0275, .012, -1.472, .0292, .528, dict(c=0x07080a, r=.05), .001, 1); done('gear', k, rays=20)
k = Kit(); k.box(-.56, .012, -.37, .56, .045, .4, ALU, .014, 2); keys(k, -.5, .5, -.3, .1, .045, .007, [dict(c=0x1b1d20, r=.55)] * 3); k.box(-.2, .0445, .14, .2, .046, .37, dict(c=0xaeb3b7, r=.25, m=.8), .001, 1); k.tube([(-.42, .04, -.365), (.42, .04, -.365)], .018, GRA, 10, 1)
l = k.at(0, .04, -.37, rx=-.32); l.box(-.56, 0, -.022, .56, .76, 0, ALU, .01, 2); l.box(-.548, .015, .0, .548, .748, .003, dict(c=0x08090a, r=.1), .002, 1); l._mesh([(-.53, .05, .0045), (.53, .05, .0045), (.53, .725, .0045), (-.53, .725, .0045)], [[0, 1, 2, 3]], [[(0, 0), (1, 0), (1, 1), (0, 1)]], dict(c=0x101418), slot='screen')
for x in (-.48, .48):
    for z in (-.3, .33): k.box(x - .03, 0, z - .03, x + .03, .014, z + .03, RUB, .004, 1)
done('laptop', k, rays=20)

# ---------- pots and plants ----------
def pot(k, r, h, m, ribs=0, slot=None): k.lathe([(0, .0), (r * .7, 0), (r * .76, .015), (r * .9, h * .45), (r * .98, h * .9), (r, h - .02), (r * .985, h), (r * .93, h), (r * .91, h * .86), (0, h * .86)], m, 72 if ribs else 40, ribs=(lambda a, y: -.028 * abs(sin(a * ribs / 2)) ** .7 * (1 if .06 * h < y < .9 * h else 0)) if ribs else None, angle=60, **({'slot': slot} if slot else {})); k.lathe([(r * .9, h * .87), (r * .5, h * .885), (0, h * .9)], SOIL, 24)
NAVY, TER = dict(c=0x244163, r=.35), dict(c=0xb76241, surf='concrete', r=.85); G = lambda x: V([x, x, x])
k = Kit(); pot(k, .62, 1.2, CER, 28); k.put(scan['pachira'], .8, 0, 1.0, 0, .4); done('fig', k, rays=14, reach=.8)
k = Kit(); pot(k, .25, .4, CER, 18); k.put(scan['fernA'], .52, 0, .3, 0); done('fern1', k, rays=20, reach=.35)
k = Kit(); pot(k, .25, .4, NAVY, 18); k.put(scan['fernB'], .46, 0, .3, 0); done('fern2', k, rays=20, reach=.35)
k = Kit(); pot(k, .24, .38, NAVY, 16); k.put(scan['calA'], .62, 0, .3, 0); done('leafy1', k, rays=20, reach=.35)
k = Kit(); pot(k, .24, .38, CER, 16); k.put(scan['calB'], .62, 0, .3, 0, 1.); done('leafy2', k, rays=20, reach=.35)
k = Kit(); k.put(scan['plantA'], .8); done('leafy3', k, rays=20, reach=.35); k = Kit(); k.put(scan['plantB'], 1); done('succulent', k, rays=20, reach=.25)
# the pieces that fold, nest and walk about
folding.table(done); folding.chair(done); folding.teacher(done, SC.SHEET)
print('from far away', {n: folding.far(A[n], q) for n, q in (('fbase', .22), ('nchair', .22), ('nseat', .3))})
# street trees: scanned trunk and twigs, put together here so a whole tree stays light
rng = np.random.default_rng(9); tr = scan['trunk'][0]; c0 = tr['p'][tr['p'][:, 1] < .5].mean(0) * [1, 0, 1]
for ti, (hh, tint, nt) in enumerate((((1.2), (1.0, 1.12, .75), 120), ((1.5), (.72, .95, .62), 150), ((1.05), (1.5, 1.35, .55), 120))):
    k = Kit(); P = tr['p'] - c0; k.put([dict(tr, p=P.astype(np.float32))], hh, ry=ti * 2.1); tips = P[(P[:, 1] > 4.6)]; pick = [int(rng.integers(len(tips)))]; dmin = np.full(len(tips), 9e9)
    for _ in range(nt - 1): dmin = np.minimum(dmin, np.linalg.norm(tips - tips[pick[-1]], axis=1) * (.85 + .3 * rng.random(len(tips)))); pick.append(int(dmin.argmax()))
    mid = tips.mean(0); RY = rot('y', ti * 2.1)
    for j, i in enumerate(pick):
        d = tips[i] - mid; d = d / max(np.linalg.norm(d), .01) + rng.normal(size=3) * .55 + [0, .35, 0]; d = RY @ (d / np.linalg.norm(d)); z = -d; x = np.cross([0, 1, 0], z); x /= max(np.linalg.norm(x), 1e-6); a = rng.random() * 6.28; y = np.cross(z, x); M = np.c_[x * cos(a) + y * sin(a), y * cos(a) - x * sin(a), z]; e = .8 + .4 * rng.random()
        k.put(scan['twigB' if j % 4 == 0 else 'twigA'], (3.3 if j % 4 == 0 else 5.6) * (.8 + .5 * rng.random()), *(RY @ tips[i] * hh), M=M, tint=V(tint) * e)
    done(f'tree{ti}', k, rays=8, reach=2.2)

# ---------- scanned things used as they are ----------
flip = lambda n, ax, a: [dict(q, p=(q['p'] @ rot(ax, a).T).astype(np.float32), n=(q['n'] @ rot(ax, a).T).astype(np.float32)) for q in scan[n]]
for n in SC.SCANS:
    if n in ('pachira', 'pachiraS', 'fernA', 'fernB', 'calA', 'calB', 'plantA', 'plantB', 'plantC', 'twigA', 'twigB', 'trunk', 'shrub'): continue
    k = Kit(); k.put([dict(q, vme=q['vme'] * 0) for q in scan[n]] if n == 'clock' else scan[n], tint=(.42, .43, .45) if n == 'ratchet' else None); done(n, k, SC.SCANS[n][6] == 'base', rays=20)
    if n == 'clock':
        for q in A[n]: q['ao'] = np.maximum(q['ao'], .9 * (np.hypot(q['p'][:, 0], q['p'][:, 1]) < .45))   # its own glass would leave the dial in the dark
pickle.dump(A, open(WORK + '/assets.pkl', 'wb')); print('models', len(A), 'triangles', sum(len(a['t']) for m in A.values() for a in m), f'{time.time() - t0:.0f}s')
