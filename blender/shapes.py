"""Modelling helpers on top of Blender: smooth sheets, tubes, turned shapes, bevelled boxes, stuffed cushions. Feet, y up, like the walkthrough."""
import bpy, bmesh, math, numpy as np; from mathutils import noise, Vector
PI = math.pi; V = np.array
def cat(P, n=8, closed=False):
    """smooth curve through points"""
    P = np.asarray(P, float); m = len(P); o = []
    for i in range(m if closed else m - 1):
        a, b, c, d = (P[(i + k) % m] if closed else P[min(max(i + k, 0), m - 1)] for k in (-1, 0, 1, 2))
        for t in np.arange(n) / n: o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed: o.append(P[-1])
    return V(o)
def rot(ax, a):
    c, s = math.cos(a), math.sin(a); return {'x': V([[1, 0, 0], [0, c, -s], [0, s, c]]), 'y': V([[c, 0, s], [0, 1, 0], [-s, 0, c]]), 'z': V([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[ax]
class Kit:
    def __init__(s): s.parts = []; s.M = np.eye(3); s.o = np.zeros(3)
    def at(s, x=0, y=0, z=0, ry=0, rx=0, rz=0):   # a copy of the kit that builds into the same model from another origin
        k = Kit(); k.parts = s.parts; k.M = s.M @ rot('y', ry) @ rot('x', rx) @ rot('z', rz); k.o = s.o + s.M @ V([x, y, z], float); return k
    def _mesh(s, verts, faces, uvs, mat, slot=None, angle=38, sub=0, thick=0, off=0, flip=False, vt=None, grain=False):
        """uvs: one per face corner. The mesh goes through Blender for thickness, subdivision and clean normals"""
        if grain and isinstance(mat, dict) and mat.get('surf') == 'wood': uvs = [[(b, a) for a, b in U] for U in uvs]   # grain runs along the length
        me = bpy.data.meshes.new('m'); me.from_pydata([tuple(p) for p in verts], [], [tuple(f[::-1] if flip else f) for f in faces]); l = me.uv_layers.new(name='uv'); fl = [u for f, U in zip(faces, uvs) for u in (U[::-1] if flip else U)]; l.data.foreach_set('uv', np.asarray(fl, np.float32).ravel())
        ob = bpy.data.objects.new('o', me); bpy.context.scene.collection.objects.link(ob)
        if thick: m = ob.modifiers.new('t', 'SOLIDIFY'); m.thickness = thick; m.offset = off; m.use_even_offset = True; m.use_quality_normals = True
        if sub: m = ob.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = sub
        me.shade_smooth(); dg = bpy.context.evaluated_depsgraph_get(); e = ob.evaluated_get(dg); d = bpy.data.meshes.new_from_object(e); d.shade_smooth()
        if angle < 180: d.set_sharp_from_angle(angle=math.radians(angle))
        d.calc_loop_triangles(); n = len(d.loops); vi = np.empty(n, np.int32); d.loops.foreach_get('vertex_index', vi); co = np.empty(len(d.vertices) * 3, np.float32); d.vertices.foreach_get('co', co); nr = np.empty(n * 3, np.float32); d.corner_normals.foreach_get('vector', nr); u = np.empty(n * 2, np.float32); d.uv_layers[0].data.foreach_get('uv', u); T = np.empty(len(d.loop_triangles) * 3, np.int32); d.loop_triangles.foreach_get('loops', T)
        p, nr, u = co.reshape(-1, 3)[vi], nr.reshape(-1, 3), u.reshape(-1, 2); _, ix, inv = np.unique(np.c_[np.round(p, 5), np.round(nr, 2), np.round(u, 4)], axis=0, return_index=True, return_inverse=True); bpy.data.objects.remove(ob)
        s.parts.append(dict(p=(p[ix] @ s.M.T + s.o).astype(np.float32), n=(nr[ix] @ s.M.T).astype(np.float32), u=u[ix], t=inv.reshape(-1)[T].reshape(-1, 3).astype(np.uint32), mat=mat, **({'slot': slot} if slot else {}))); return s.parts[-1]
    def sheet(s, f, nu, nv, mat, closeu=False, closev=False, **k):
        g = V([[f(i / nu, j / nv) for i in range(nu + 1)] for j in range(nv + 1)], float); du = np.r_[0, np.cumsum(np.linalg.norm(np.diff(g, axis=1), axis=2).mean(0))]; dv = np.r_[0, np.cumsum(np.linalg.norm(np.diff(g, axis=0), axis=2).mean(1))]; mu, mv = nu if closeu else nu + 1, nv if closev else nv + 1; vs = g[:mv, :mu].reshape(-1, 3); id_ = lambda i, j: (j % mv) * mu + i % mu
        F, U = [], []
        for j in range(nv):
            for i in range(nu): F.append([id_(i, j), id_(i + 1, j), id_(i + 1, j + 1), id_(i, j + 1)]); U.append([(du[i], dv[j]), (du[i + 1], dv[j]), (du[i + 1], dv[j + 1]), (du[i], dv[j + 1])])
        return s._mesh(vs, F, U, mat, **k)
    def tube(s, path, r, mat, seg=12, smooth=8, closed=False, squash=1, up=None, caps=True, **k):
        P = cat(path, smooth, closed) if smooth > 1 else V(path, float); m = len(P); T = np.roll(P, -1, 0) - np.roll(P, 1, 0) if closed else np.gradient(P, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9); N = np.zeros_like(P); a = V(up if up is not None else ([0, 1, 0] if abs(T[0][1]) < .9 else [1, 0, 0]), float)
        for i in range(m): a = a - T[i] * (a @ T[i]); a /= max(np.linalg.norm(a), 1e-9); N[i] = a
        B = np.cross(T, N); R = (lambda t: r) if not callable(r) else r; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; vs, F, U = [], [], []
        for i in range(m):
            q = R(i / (m - 1)); q = q if isinstance(q, (tuple, list)) else (q * squash, q)
            for j in range(seg): b = j / seg * 2 * PI; vs.append(P[i] + N[i] * math.cos(b) * q[0] + B[i] * math.sin(b) * q[1])
        c0 = 2 * PI * (R(.5)[1] if isinstance(R(.5), (tuple, list)) else R(.5))
        for i in range(m if closed else m - 1):
            for j in range(seg): i2 = (i + 1) % m; F.append([i * seg + j, i * seg + (j + 1) % seg, i2 * seg + (j + 1) % seg, i2 * seg + j]); y0, y1 = L[i], L[i2] if i2 else L[i] + .05; U.append([(j / seg * c0, y0), ((j + 1) / seg * c0, y0), ((j + 1) / seg * c0, y1), (j / seg * c0, y1)])
        if caps and not closed: F += [list(range(seg))[::-1], [(m - 1) * seg + j for j in range(seg)]]; U += [[(math.cos(j / seg * 2 * PI) * .05, math.sin(j / seg * 2 * PI) * .05) for j in range(seg)]] * 2
        return s._mesh(vs, F, U, mat, grain=True, **k)
    def lathe(s, prof, mat, seg=32, ribs=None, smooth=0, **k):
        """profile (radius, height) from the bottom inside round to the top inside"""
        Q = cat([(a, b, 0) for a, b in prof], smooth)[:, :2] if smooth else V(prof, float); m = len(Q); vs = []; F, U = [], []; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
        for i, (r, y) in enumerate(Q):
            for j in range(seg): a = j / seg * 2 * PI; q = r * (1 + (ribs(a, y) if ribs else 0)); vs.append((math.cos(a) * q, y, -math.sin(a) * q))
        rm = max(Q[:, 0])
        for i in range(m - 1):
            for j in range(seg): f = [i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j]; F.append(f); U.append([(j / seg * 2 * PI * rm, L[i]), ((j + 1) / seg * 2 * PI * rm, L[i]), ((j + 1) / seg * 2 * PI * rm, L[i + 1]), (j / seg * 2 * PI * rm, L[i + 1])])
        p = s._mesh(vs, F, U, mat, grain=True, **k); t = p['t']; q = p['p'][t]; ok = np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1) > 1e-8; p['t'] = t[ok]; return p
    def box(s, x0, y0, z0, x1, y1, z1, mat, r=.02, seg=2, **k):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts: v.co = Vector((x0 + (v.co.x + .5) * (x1 - x0), y0 + (v.co.y + .5) * (y1 - y0), z0 + (v.co.z + .5) * (z1 - z0)))
        r = min(r, (x1 - x0) * .49, (y1 - y0) * .49, (z1 - z0) * .49)
        if r > 0: bmesh.ops.bevel(bm, geom=bm.edges[:] + bm.verts[:], offset=r, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
        bm.normal_update(); vs = [tuple(v.co) for v in bm.verts]; F = [[v.index for v in f.verts] for f in bm.faces]; U = []
        for f in bm.faces: n = [abs(c) for c in f.normal]; a = n.index(max(n)); U.append([((v.co.z, v.co.y) if a == 0 else (v.co.x, v.co.z) if a == 1 else (v.co.x, v.co.y)) for v in f.verts])
        if isinstance(mat, dict) and mat.get('surf') == 'wood': g = int(np.argmax([x1 - x0, y1 - y0, z1 - z0])); U = [[(c[g], sum(c) - c[g]) for c in (vs[i] for i in f)] for f in F]
        bm.free(); k.setdefault('angle', 50); return s._mesh(vs, F, U, mat, **k)
    def cushion(s, x, y, z, w, h, d, mat, r=.12, puff=.04, n=10, wr=.012, seed=0, piping=None, dish=0, shape=None, **k):
        """stuffed, slightly wrinkled block; piping: material for the welt round the top and bottom edge (y is the thin way)"""
        H = V([w, h, d]) / 2; r = min(r, H.min() * .98); vs, ids, F, U = [], {}, [], []
        def pt(q):
            q = V(q); c = np.clip(q * H, -(H - r), H - r); e = q * H - c; l = np.linalg.norm(e); p = c + (e / l * r if l > 1e-9 else 0); m = np.abs(q); ax = [i for i in range(3) if m[i] > .999]
            f = [(1 - q[(a + 1) % 3] ** 2) * (1 - q[(a + 2) % 3] ** 2) for a in range(3)]
            for a in ax: p[a] += np.sign(q[a]) * (f[a] ** .6 * (puff if a == 1 else puff * .45) - (dish * f[a] if a == 1 and q[1] > 0 else 0))
            b = V([x, y, z]) + p; nn = p / max(np.linalg.norm(p), 1e-9); g = noise.noise(Vector((b * 3.1 + seed * 7.3).tolist())) * .6 + noise.noise(Vector((b * V([9, 4, 9]) + seed).tolist())) * .5; p = p + nn * g * wr * (1.2 - min(1, sum(f[a] for a in ax)) * .7)
            return shape(p) if shape else p
        # cube surface, points gathered towards the edges where the curve is
        g = np.sin((np.arange(n + 1) / n - .5) * PI) * .55 + (np.arange(n + 1) / n * 2 - 1) * .45
        for a in range(3):
            for sg in (-1, 1):
                b, c = (a + 1) % 3, (a + 2) % 3; id_ = {}
                for i in range(n + 1):
                    for j in range(n + 1):
                        q = [0, 0, 0]; q[a] = sg; q[b] = g[i]; q[c] = g[j]; key = tuple(np.round(q, 4))
                        if key not in ids: ids[key] = len(vs); vs.append(V([x, y, z]) + pt(q))
                        id_[i, j] = ids[key]
                for i in range(n):
                    for j in range(n): f = [id_[i, j], id_[i + 1, j], id_[i + 1, j + 1], id_[i, j + 1]]; f = f if sg > 0 else f[::-1]; F.append(f); U.append([((vs[v][2], vs[v][1]) if a == 0 else (vs[v][0], vs[v][2]) if a == 1 else (vs[v][0], vs[v][1])) for v in f])
        o = s._mesh(vs, F, U, mat, angle=180, **k)
        if piping is not None:
            for sg in (-1, 1):
                P = []; q = r * .72; ex, ez = H[0] - r, H[2] - r
                for cx, cz, a0 in ((1, 1, 0), (-1, 1, PI / 2), (-1, -1, PI), (1, -1, 1.5 * PI)):
                    for b in np.linspace(0, PI / 2, 5): e = V([cx * ex + math.cos(a0 + b) * q, sg * (H[1] - r + q), cz * ez + math.sin(a0 + b) * q]); P.append(e)
                C, P = P, []      # evenly spaced points, so the welt cannot swing out at the corners
                for a, b in zip(C, C[1:] + C[:1]):
                    m = max(1, int(np.linalg.norm(b - a) / .12))
                    for i in range(m): e = a + (b - a) * i / m; P.append(V([x, y, z]) + (shape(e) if shape else e))
                s.tube(P, .015, piping, seg=6, smooth=1, closed=True, angle=180, **k)
        return o
    def put(s, other, k=1, x=0, y=0, z=0, ry=0, tint=None, M=None):
        """adds another finished model"""
        R = (rot('y', ry) if M is None else M) * 1.0
        for a in other: b = dict(a); b['p'] = ((a['p'] * k) @ R.T + V([x, y, z])) @ s.M.T + s.o; b['n'] = a['n'] @ R.T @ s.M.T; b['p'], b['n'] = b['p'].astype(np.float32), b['n'].astype(np.float32); (tint is not None) and b.update(vt=np.broadcast_to(V(tint, float), (len(b['p']), 3)).copy()); s.parts.append(b)
        return s
def merge(parts):
    """joins parts that share a material"""
    g = {}
    for a in parts: g.setdefault((repr(a['mat']), a.get('slot'), a.get('nocast', False)), []).append(a)
    out = []
    for L in g.values():
        o = np.cumsum([0] + [len(a['p']) for a in L[:-1]]); q = dict(p=np.concatenate([a['p'] for a in L]), n=np.concatenate([a['n'] for a in L]), u=np.concatenate([a['u'] for a in L]).astype(np.float32), t=np.concatenate([a['t'].astype(np.int64) + b for a, b in zip(L, o)]).astype(np.uint32), mat=L[0]['mat'])
        if L[0].get('slot'): q['slot'] = L[0]['slot']
        if L[0].get('nocast'): q['nocast'] = True
        if any('vt' in a for a in L): q['vt'] = np.concatenate([a.get('vt', np.ones((len(a['p']), 3))) for a in L]).astype(np.float32)
        if any('vme' in a for a in L): q['vme'] = np.concatenate([a.get('vme', np.zeros(len(a['p']))) for a in L]).astype(np.float32)
        out.append(q)
    return out
def shade(parts, floor=True, rays=28, reach=None):
    """soft contact shading stored on the vertices, traced against the model itself (and the floor it stands on)"""
    from mathutils.bvhtree import BVHTree
    o = np.cumsum([0] + [len(a['p']) for a in parts[:-1]]); P = np.concatenate([a['p'] for a in parts]); T = np.concatenate([a['t'].astype(np.int64) + b for a, b in zip(parts, o)]); lo, hi = P.min(0), P.max(0); D = reach or float(np.clip((hi - lo).max() * .35, .08, .9)); T = T.tolist(); Q = P.tolist()
    if floor: b = len(Q); y = float(lo[1]) - .002; m = D * 2; Q += [[lo[0] - m, y, lo[2] - m], [hi[0] + m, y, lo[2] - m], [hi[0] + m, y, hi[2] + m], [lo[0] - m, y, hi[2] + m]]; T += [[b, b + 1, b + 2], [b, b + 2, b + 3]]
    tree = BVHTree.FromPolygons(Q, T, all_triangles=True); rng = np.random.default_rng(5); z = 1 - 2 * (np.arange(rays) + .5) / rays; f = np.arange(rays) * 2.39996; S = np.c_[np.cos(f) * np.sqrt(1 - z * z), z, np.sin(f) * np.sqrt(1 - z * z)]; cast = tree.ray_cast
    for a in parts:
        E = a['p'] + a['n'] * max(.0015, D * .006); r = np.empty(len(E), np.float32); C = a['n'][:, None] * 1.001 + S[None]; C /= np.linalg.norm(C, axis=2, keepdims=True)
        for i in range(len(E)):
            s = 0.; e = Vector(E[i].tolist())
            for d in C[i].tolist():
                h = cast(e, d, D)[3]
                if h is not None: s += 1 - h / D * .85
            r[i] = 1 - s / rays
        a['ao'] = np.clip(r, 0, 1) ** 1.1
    return parts
