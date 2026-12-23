"""The folding table, the nesting chair and the teacher: the pieces that visitors move about, each split into the parts that move on their own.
   Feet, y up, origin on the floor; +z is where people sit. The page turns the parts (src/js/units.js), so every hinge below has to match the numbers there."""
import math, numpy as np
from shapes import *
L, D, H, PIVOT, POST = 4.5, 2.25, 2.46, 2.24, 1.87         # table: 54 x 27 in., 29 1/2 in. high; the hinge of the top; where the two legs stand
HINGE = (1.42, .20)                                          # chair: height and depth of the bar the seat turns on
TOP = dict(c=0x3e3c3a, surf='wood', r=.52, ns=.7); EDGE = dict(c=0x1b1d20, surf='plastic', r=.5); LEG = dict(c=0x4b5056, r=.42, m=.55); SIL = dict(c=0xc6cacd, r=.33, m=.75); BLK = dict(c=0x1b1d1f, surf='plastic', r=.55); RUB = dict(c=0x141516, r=.8); FAB = dict(c=0x1e2023, surf='weave', r=1., ns=1.1); ORA = dict(c=0xd4570a, r=.5)

def plate(k, w, h, t, r, mat, edge, z=False, seg=6):
    """a flat board with rounded corners lying in x and z (or standing in x and y), its thin edge in another colour"""
    P = [(sx * (w / 2 - r) + math.cos(a) * r, sy * (h / 2 - r) + math.sin(a) * r) for sx, sy, a0 in ((1, 1, 0), (-1, 1, PI / 2), (-1, -1, PI), (1, -1, 1.5 * PI)) for a in (a0 + i / seg * PI / 2 for i in range(seg + 1))]; n = len(P); e = .008
    q = (lambda x, y, d: (x, y, d)) if z else (lambda x, y, d: (x, d, -y)); inset = lambda f: [(x * (1 - 2 * f / w), y * (1 - 2 * f / h)) for x, y in P]
    for s in (1, -1):
        v = [q(x, y, s * t / 2) for x, y in inset(e)]; k._mesh(v if s > 0 else v[::-1], [list(range(n))], [[(x * .22 + .1, y * 1.5) for x, y in (P if s > 0 else P[::-1])]], mat, angle=30)   # stretched, so the grain runs in long straight streaks
    R = [q(x, y, d) for f, d in ((e, t / 2), (0, t / 2 - e), (0, -t / 2 + e), (e, -t / 2)) for x, y in inset(f)]
    k._mesh(R, [[j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n] for j in range(3) for i in range(n)], [[(i * .1, j * .03), (i * .1, j * .03 + .03), (i * .1 + .1, j * .03 + .03), (i * .1 + .1, j * .03)] for j in range(3) for i in range(n)], edge, angle=60)

def wheel(k, lock=False):
    """a twin-wheel caster on a stem, origin on the floor; the lockable ones have a foot pedal"""
    for x in (-.047, .047): k.at(x, .094, -.03, rz=PI / 2).lathe([(0, -.03), (.05, -.03), (.082, -.03), (.094, -.018), (.094, .018), (.082, .03), (.05, .03), (0, .03)], RUB, 16)
    k.sheet(lambda u, v: ((u - .5) * .075, .094 + sin(v * PI * .8 + .25) * .108, -.03 - cos(v * PI * .8 + .25) * .108), 1, 7, BLK, thick=.012); k.lathe([(0, .19), (.034, .19), (.034, .255), (.027, .27), (0, .27)], BLK, 10)
    if lock: k.box(-.035, .125, -.2, .035, .145, -.1, BLK, .006, 1)
sin, cos = math.sin, math.cos

def table(done):
    # the top, measured from its hinge
    k = Kit(); t = .082; plate(k.at(0, H - PIVOT - t / 2, 0), L - .004, D - .004, t, .07, TOP, EDGE)
    for s in (-1, 1): k.box(s * 1.75 - .05, H - PIVOT - t - .05, -.8, s * 1.75 + .05, H - PIVOT - t + .002, .8, LEG, .01, 1); k.box(s * 1.75 - .035, -.045, -.09, s * 1.75 + .035, H - PIVOT - t, .09, LEG, .012, 1)
    k.at(1.75, .05, .62).box(-.03, -.09, -.03, .03, .05, .03, BLK, .01, 1); done('ftop', k, floor=False)
    # legs, casters and the bar between them
    k = Kit(); k.tube([(-POST, PIVOT, 0), (POST, PIVOT, 0)], .04, LEG, 12, 1)
    for s in (-1, 1):
        q = k.at(s * POST); q.tube([(0, .42, 0), (0, 1.2, 0), (0, PIVOT - .1, 0)], lambda t: (.058, .05), LEG, 14, 1, up=(0, 0, 1)); q.box(-.055, PIVOT - .13, -.075, .055, PIVOT + .065, .075, BLK, .022, 2)
        for z in (-1, 1): q.tube([(0, .72, 0), (0, .55, z * .05), (0, .43, z * .24), (0, .33, z * .6), (0, .285, z * .84)], lambda t: (.05 - .012 * t, .05 - .008 * t), LEG, 12, 4, up=(1, 0, 0)); wheel(q.at(0, 0, z * .8, ry=.35 * s * z + (PI if z > 0 else 0)), z > 0)
    q = k.at(POST + .057, PIVOT - .03, 0, rz=-PI / 2); q.lathe([(0, 0), (.062, 0), (.066, .012), (.06, .03), (0, .034)], dict(c=0x9ba1a6, r=.35, m=.7), 20); q.lathe([(0, .034), (.028, .034), (.026, .038), (0, .038)], ORA, 14); done('fbase', k)
    # the panel that hides people's knees
    k = Kit(); plate(k.at(0, 1.5), 3.42, .94, .05, .07, TOP, EDGE, z=True)
    for s in (-1, 1): k.box(s * 1.2 - .05, 1.86, .02, s * 1.2 + .05, 2.12, .036, LEG, .004, 1); k.box(s * 1.2 - .05, 2.105, -.02, s * 1.2 + .05, 2.12, .036, LEG, .004, 1)
    done('fpanel', k, floor=False)

def chair(finish):
    def done(n, k, **q):   # 22 in. wide over the arms
        for a in k.parts: a['p'][:, 0] *= .95
        finish(n, k, **q)
    k = Kit()
    for s in (-1, 1):
        A = [(s * .77, 2.66, .64), (s * .77, 2.15, .66), (s * .775, 1.98, .60), (s * .78, HINGE[0], HINGE[1]), (s * .78, .66, -.62), (s * .78, .5, -.72), (s * .78, .24, -.74)]
        B = [(s * .875, 2.2, -.40), (s * .87, HINGE[0], HINGE[1] - .03), (s * .865, .66, .80), (s * .865, .5, .90), (s * .865, .24, .92)]
        for P in (A, B): k.tube(P, .036, SIL, 12, 4, up=(1, 0, 0))
        wheel(k.at(s * .78, 0, -.74, ry=PI * .5 + .5 * s)); wheel(k.at(s * .865, 0, .92, ry=.7 * s))
        k.at(s * .77, HINGE[0], HINGE[1], rz=PI / 2).lathe([(0, -.13), (.05, -.13), (.05, .06), (0, .06)], SIL, 14)
        # the arm: starts on top of the upright, bows out and drops onto the front tube
        k.tube([(s * .765, 2.69, .72), (s * .79, 2.71, .60), (s * .88, 2.72, .36), (s * .915, 2.66, .05), (s * .92, 2.52, -.26), (s * .915, 2.41, -.40), (s * .90, 2.30, -.43), (s * .885, 2.12, -.345)], lambda t: (.026 + .012 * t, .055 + .02 * sin(min(1, t * 1.25) * PI) - .012 * t), BLK, 12, 5, up=(0, 1, .2))
        k.at(s * .77, 2.6, .64).lathe([(0, 0), (.05, 0), (.05, .08), (.03, .12), (0, .125)], BLK, 14); k.box(s * .73 - .035, 2.14, .60, s * .73 + .035, 2.56, .67, SIL, .012, 1)
    k.tube([(-.78, HINGE[0], HINGE[1]), (.78, HINGE[0], HINGE[1])], .036, SIL, 12, 1)
    # back: net in a flexible black frame with a wide border, square shoulders below and a rounded top
    def w(v): return .70 - .04 * (1 - v) ** 2 - .05 * v ** 5
    def at(X, v): return V([X * w(v), 1.93 + v * 1.13 - .15 * X * X * v ** 3, .66 - .10 * sin(v * 2.4) + v * .26 - .07 * X * X + .03])
    def edge(t):   # once round, corners rounded
        a = t * 2 * PI; n = 5.5; c, s = math.cos(a), math.sin(a); f = (abs(c) ** n + abs(s) ** n) ** (-1 / n); return c * f, .5 + .5 * s * f
    N = 56; rim = [at(*edge(i / N)) for i in range(N)]
    k.tube(rim, lambda t: (.022, .03), BLK, 8, 1, closed=True, angle=180)
    def band(u, v): X, y = edge(u); g = 1 - v * .19; X2 = X * g; y2 = .5 + (y - .5) * (1 - v * .22); return at(X2, y2) + V([0, 0, .004 - .012 * sin(v * PI)])
    k.sheet(band, N, 3, dict(BLK, two=True), closeu=True, angle=180); inner = lambda u, v: at((u - .5) * 2 * .83, .5 + (v - .5) * .80)
    k.sheet(lambda u, v: at((u - .5) * 2 * .86, .5 + (v - .5) * .82) + V([0, 0, .005]), 8, 8, dict(c=0x222426), slot='net', angle=180); done('nchair', k)
    # seat: a padded oval on a black shell, measured from its hinge bar
    k = Kit()
    def oval(t, f, y):   # t: once round, f: 0 in the middle, 1 at the edge
        a = t * 2 * PI; c, s = cos(a), sin(a); q = (abs(c) ** 2.7 + abs(s) ** 2.7) ** (-1 / 2.7) * f; X, Z = c * q, s * q; return V([X * (.70 - .05 * max(0, Z)), y + .05 - .09 * max(0, -Z) ** 3 + .03 * X * X, -.55 + Z * .57])
    N = 44; k.sheet(lambda u, v: oval(-u, max(.002, 1 - v), .10 + .05 * (1 - (1 - v) ** 6) + .012 * v), N, 7, FAB, closeu=True, angle=180)
    k.sheet(lambda u, v: oval(-u, 1 + .035 * sin(v * PI), -.03 + .13 * v), N, 4, FAB, closeu=True, angle=180); k.tube([oval(i / N, 1.0, -.038) for i in range(N)], .024, BLK, 6, 1, closed=True, angle=180)
    k.sheet(lambda u, v: oval(u, max(.002, 1 - v), -.05 - .03 * v), N, 5, BLK, closeu=True, angle=180)
    for i in range(-3, 4): k.box(i * .16 - .008, -.07, -.92 + .04 * abs(i), i * .16 + .008, .0, -.12, BLK, .002, 1)
    for z in (-.72, -.46): k.box(-.5, -.062, z - .008, .5, .0, z + .008, BLK, .002, 1)
    for s in (-1, 1): k.at(s * .55, 0, 0, rz=PI / 2).lathe([(0, -.07), (.075, -.07), (.075, .07), (0, .07)], BLK, 16); k.box(s * .55 - .06, -.04, -.18, s * .55 + .06, .03, .02, BLK, .015, 1)
    k.box(-.12, -.076, -.66, .12, -.071, -.54, dict(c=0xe9e9e4, r=.7), .0, 1); done('nseat', k, floor=False)

# ---------- the teacher, 5 ft 8 in., facing -z: made by teacher.py, only packed here ----------
import os; WHO = os.path.dirname(os.path.abspath(__file__)) + '/teacher/'; LOOK = dict(skin=(1024, 1), suit=(1024, 1), shoes=(256, 1), hair=(512, .13), brows=(256, .35), eyes=(256, 1))
def ask(sheet):
    for k, (px, _) in LOOK.items(): sheet.ask('teacher ' + k, {n: f'{WHO}{k}_{n}.png' for n in ('diff', 'alpha', 'nor') if os.path.exists(f'{WHO}{k}_{n}.png')}, px)
def teacher(done, sheet):
    z = np.load(WHO + 'teacher.npz'); k = Kit(); k.put([dict(p=z[n + '_p'], n=z[n + '_n'], u=sheet.uv('teacher ' + n, z[n + '_u']), t=z[n + '_t'], mat=dict(atlas=True, c=[c] * 3, cut=n in ('hair', 'brows'), two=n in ('hair', 'brows'))) for n, (_, c) in LOOK.items()], 1); done('teacher', k, rays=20)

def far(parts, keep):
    """a lighter copy of each part for when the piece is far away: there can be a hundred of them in one view"""
    import bpy
    for a in parts:
        me = bpy.data.meshes.new('far'); V_, inv = np.unique(np.round(a['p'], 5), axis=0, return_inverse=True); inv = inv.reshape(-1); T_ = inv[a['t']]; ok = (T_[:, 0] != T_[:, 1]) & (T_[:, 1] != T_[:, 2]) & (T_[:, 0] != T_[:, 2]); me.from_pydata(V_.tolist(), [], T_[ok].tolist()); uv = me.uv_layers.new(name='u'); uv.data.foreach_set('uv', a['u'][a['t'][ok]].astype(np.float32).ravel()); at = me.attributes.new('ao', 'FLOAT', 'CORNER'); at.data.foreach_set('value', a['ao'][a['t'][ok]].astype(np.float32).ravel())
        o = bpy.data.objects.new('far', me); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new('less', 'DECIMATE'); d.ratio = keep; bpy.context.view_layer.update(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); m.shade_smooth(); m.set_sharp_from_angle(angle=math.radians(50)); m.calc_loop_triangles(); L = len(m.loops)
        get = lambda c, n, k, f: (lambda b: (c.foreach_get(n, b), b)[1])(np.empty(L * k, f)).reshape(L, k); vi = get(m.loops, 'vertex_index', 1, np.int32)[:, 0]; P = np.array([v.co[:] for v in m.vertices], np.float32)[vi]; N = get(m.corner_normals, 'vector', 3, np.float32); U = get(m.uv_layers['u'].data, 'uv', 2, np.float32); O = get(m.attributes['ao'].data, 'value', 1, np.float32); T3 = np.array([t.loops[:] for t in m.loop_triangles])
        _, i, iv = np.unique(np.c_[P.round(4), N.round(1), U.round(3)], axis=0, return_index=True, return_inverse=True); a['far'] = dict(p=P[i], n=N[i], u=U[i], ao=O[i, 0], t=iv.reshape(-1)[T3].reshape(-1, 3).astype(np.uint32)); e.to_mesh_clear(); bpy.data.objects.remove(o)
    return sum(len(a['far']['t']) for a in parts)
