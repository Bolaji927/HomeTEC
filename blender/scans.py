"""Scanned models from Poly Haven (CC0): loads, simplifies, straightens and fits them, and packs all their pictures into one 4096 px sheet."""
import bpy, os, glob, re, json, math, numpy as np; from mathutils import Matrix, Euler, Vector
import OpenImageIO as oi; from bp import HERE, WORK
SRC = HERE + '/cache/model/'; FT = 1 / .3048
# name: (model, parts to use, triangles wanted, sheet tile in px, turn in degrees (Blender axes), size in feet (longest side) or None, where the origin goes: base / hook / centre)
E90 = (90, 0, 0); SCANS = {
 'drill': ('Drill_01', '', 2600, 512, (0, 0, 90), None, 'base'), 'hammer': ('wooden_hammer_01', '', 1500, 512, (0, 0, 0), 1.05, 'hook'), 'pliers': ('pliers', '', 1500, 256, (0, 0, 0), .72, 'hook'), 'driver': ('screwdriver', '', 900, 256, (180, 0, 0), .8, 'hook'),
 'wrench': ('combination_wrench', '', 900, 256, (90, 0, 0), .95, 'hook'), 'ratchet': ('ratchet_wrench', '', 1300, 256, (0, 0, 90), .85, 'hook'), 'tape': ('measuring_tape_01', '', 1500, 256, (0, 0, 90), None, 'base'), 'saw': ('handsaw_wood', '', 1500, 512, (0, 0, 90), 2.2, 'hook'), 'plane': ('hand_plane_no4', '', 2600, 512, (0, 0, 0), None, 'base'), 'vice': ('bench_vice_01', '', 3000, 512, (0, 0, 0), None, 'base'),
 'gloves': ('garden_gloves_01', '', 2200, 512, (0, 0, 0), None, 'base'), 'torch': ('propane_torch', '', 2000, 256, (0, 0, 0), None, 'base'), 'spray': ('spray_paint_bottles', '', 1800, 256, (0, 0, 0), None, 'base'), 'lube': ('lubricant_spray', '', 1400, 256, (0, 0, 0), None, 'base'),
 'cleaner1': ('all_purpose_cleaner', '', 1800, 256, (0, 0, 0), None, 'base'), 'cleaner2': ('bleach_bottle', '', 1500, 256, (0, 0, 0), None, 'base'), 'cleaner3': ('multi_cleaner_5_litre', '', 1800, 256, (0, 0, 0), None, 'base'), 'cleaner4': ('multi_cleaner_bottle', '', 1500, 256, (0, 0, 0), None, 'base'),
 'sign': ('WetFloorSign_01', '', 1500, 512, (0, 0, 0), None, 'base'), 'broom': ('plastic_broom', '', 1500, 256, (0, 0, 0), None, 'base'), 'alarm': ('fire_alarm', '', 1200, 256, None, .42, 'wall'), 'clipboard': ('clipboard', '', 700, 256, None, None, 'base'), 'clock': ('wall_clock', '', 1500, 512, None, 1.0, 'wall'),
 'apple': ('food_apple_01', '', 700, 256, (0, 0, 0), None, 'base'), 'lemon': ('lemon', '', 700, 256, (0, 0, 0), None, 'base'), 'lime': ('food_lime_01', '', 600, 256, (0, 0, 0), None, 'base'), 'bananas': ('bananas', 'bunch|cluster|stack', 1500, 256, (0, 0, 0), None, 'base'), 'bowl': ('wooden_bowl_02', '', 1500, 256, (0, 0, 0), None, 'base'),
 'basket': ('wicker_basket_01', '', 5000, 512, (0, 0, 0), None, 'base'), 'board': ('wooden_cutting_board', '', 700, 512, (0, 0, 0), None, 'base'), 'vase1': ('ceramic_vase_01', '', 1200, 256, (0, 0, 0), None, 'base'), 'crate': ('plastic_crate_03', '', 4000, 512, (0, 0, 0), None, 'base'), 'pillows': ('throw_pillows_01', '', 3000, 512, (0, 0, 0), None, 'base'),
 'plantA': ('potted_plant_02', 'leaves|pot$', 5200, 512, (0, 0, 0), 1.35, 'base'), 'plantB': ('potted_plant_04', '', 4200, 512, (0, 0, 0), None, 'base'), 'plantC': ('potted_plant_01', 'leaves|pot$|stem', 7500, 512, (0, 0, 0), None, 'base'),
 'fernA': ('fern_02', '_c$', 2248, 1024, (0, 0, 0), None, 'base'), 'fernB': ('fern_02', '_b$', 2384, 1024, (0, 0, 0), None, 'base'), 'calA': ('calathea_orbifolia_01', '_c$', 2600, 1024, (0, 0, 0), None, 'base'), 'calB': ('calathea_orbifolia_01', '_b$', 2600, 1024, (0, 0, 0), None, 'base'),
 'pachira': ('pachira_aquatica_01', '_d$', 21000, 1024, (0, 0, 0), None, 'base'), 'pachiraS': ('pachira_aquatica_01', '_c$', 11000, 1024, (0, 0, 0), None, 'base'), 'twigA': ('tree_small_02', 'leaves_d_LOD1', 65, 512, None, None, 'raw'), 'twigB': ('tree_small_02', 'leaves_a_LOD1', 145, 512, None, None, 'raw'), 'trunk': ('tree_small_02', 'trunk', 2200, 512, (0, 0, 0), None, 'raw'), 'shrub': ('shrub_02', '_a|_b', 6000, 512, (0, 0, 0), None, 'base'),
}
def rd(p, n=None):
    a = oi.ImageBuf(p).get_pixels(oi.FLOAT); a = a if a.ndim == 3 else a[..., None]
    if n:   # area shrink
        h, w = a.shape[:2]; a = a[:h // n * n, :w // n * n] if h > n else a
        if h > n and h % n == 0: a = a.reshape(n, h // n, n, w // n, -1).mean((1, 3))
    return a
class Sheet:
    SIZE = 4096
    def __init__(s): s.tiles = {}; s.want = {}
    def ask(s, key, files, px): s.want.setdefault(key, [files, px]); s.want[key][1] = max(px, s.want[key][1])
    def lay(s):
        g = 256; n = s.SIZE // g; used = np.zeros((n, n), bool)
        for k, (f, px) in sorted(s.want.items(), key=lambda q: -q[1][1]):
            w = px // g; y, x = next((y, x) for y in range(0, n - w + 1, w) for x in range(0, n - w + 1, w) if not used[y:y + w, x:x + w].any()); used[y:y + w, x:x + w] = True; s.tiles[k] = (x * g, y * g, px)
        print('sheet filled', used.mean().round(2))
    def uv(s, k, u): x, y, px = s.tiles[k]; m = 1.5; u = np.clip(u, 0, 1); return np.c_[(x + m + u[:, 0] * (px - 2 * m)) / s.SIZE, 1 - (y + m + (1 - u[:, 1]) * (px - 2 * m)) / s.SIZE]
    def paint(s, out):
        A = np.zeros((s.SIZE, s.SIZE, 4), np.float32); A[..., 3] = 1; N = np.zeros((s.SIZE, s.SIZE, 3), np.float32); N[:] = (.5, .5, .7)
        for k, (f, _) in s.want.items():
            x, y, px = s.tiles[k]; a = rd(f['diff'], px)[..., :3]
            if 'alpha' in f:   # leaf colour is spread into the empty parts so edges never show black
                al = rd(f['alpha'], px)[..., :1]; w = al > .3; c = a * w; q = w.astype(np.float32)
                for _i in range(24):
                    c2 = sum(np.roll(c, d, ax) for ax in (0, 1) for d in (1, -1)); q2 = sum(np.roll(q, d, ax) for ax in (0, 1) for d in (1, -1)); e = (q == 0) & (q2 > 0); c = np.where(e, c2 / np.maximum(q2, 1), c); q = np.where(e, 1, q)
                a = np.where(q > 0, c, a[w[..., 0]].mean(0) if w.any() else a); A[y:y + px, x:x + px, 3:4] = np.clip((al - .5) * 1.4 + .55, 0, 1)
            A[y:y + px, x:x + px, :3] = a
            if 'nor' in f: N[y:y + px, x:x + px, :2] = rd(f['nor'], px)[..., :2]
            if 'rough' in f: r = rd(f['rough'], px); N[y:y + px, x:x + px, 2] = r[..., 0]
        for p, a in ((out + '_a.png', A), (out + '_n.png', N)): b = oi.ImageBuf(oi.ImageSpec(s.SIZE, s.SIZE, a.shape[2], 'uint8')); b.set_pixels(oi.ROI(), np.ascontiguousarray(np.clip(a, 0, 1))); b.write(p)
SHEET = Sheet()
def pics(mat):
    o = {}
    for n in mat.node_tree.nodes:
        if n.type != 'TEX_IMAGE' or not n.image: continue
        f = bpy.path.abspath(n.image.filepath); b = os.path.basename(f).lower()
        for k, r in (('nor', '_nor'), ('rough', 'rough'), ('metal', 'metal'), ('alpha', 'alpha'), ('diff', '_diff|_col'), ('arm', '_arm')):
            if re.search(r, b): o.setdefault(k, f); break
    return o
def load(name):
    """list of parts in y-up feet, u still in the model's own picture; second value of each part says which picture set"""
    mid, want, tris, px, turn, size, org = SCANS[name]; bpy.ops.wm.open_mainfile(filepath=glob.glob(SRC + mid + '/*.blend')[0]); obs = [o for o in bpy.data.objects if o.type == 'MESH' and (not want or re.search(want, o.name)) and (want or 'LOD' not in o.name or 'LOD0' in o.name)]
    if not obs: obs = [o for o in bpy.data.objects if o.type == 'MESH']
    R = Euler([math.radians(a) for a in turn or (0, 0, 0)]).to_matrix().to_4x4(); dg = bpy.context.evaluated_depsgraph_get(); raw = []
    for o in obs:
        if bpy.context.scene.objects.get(o.name) is None: bpy.context.scene.collection.objects.link(o)
        o.hide_viewport = False; o.hide_set(False); full = sum(max(0, len(p.vertices) - 2) for p in o.data.polygons)
        o['full'] = full
    total = sum(o['full'] for o in obs)
    for o in obs:
        if total > tris * 1.05: m = o.modifiers.new('less', 'DECIMATE'); m.ratio = tris / total
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    for o in obs:
        e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); T = np.array([t.loops[:] for t in me.loop_triangles]).reshape(-1, 3); mi = np.array([t.material_index for t in me.loop_triangles]); L = len(me.loops)
        vi = np.empty(L, np.int32); me.loops.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); n = np.empty(L * 3, np.float32); me.corner_normals.foreach_get('vector', n); u = np.zeros(L * 2)
        if me.uv_layers.active: me.uv_layers.active.data.foreach_get('uv', u)
        M = np.array(R @ o.matrix_world); p = co.reshape(-1, 3)[vi] @ M[:3, :3].T * FT + M[:3, 3] * FT; q = n.reshape(-1, 3) @ np.linalg.inv(M[:3, :3]); q /= np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9)
        for k in np.unique(mi):
            mt = o.material_slots[k].material if len(o.material_slots) > k else None
            if mt is None: continue
            f = pics(mt)
            if 'diff' not in f: print('  no picture', name, mt.name, list(f)); continue
            t = T[mi == k]; key = np.c_[np.round(p, 5), np.round(q, 2), np.round(u.reshape(-1, 2), 5)][t.ravel()]; _, idx, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); s = t.ravel()[idx]
            raw.append([p[s], q[s], u.reshape(-1, 2)[s], inv.reshape(-1, 3).astype(np.uint32), mid + ':' + re.sub(r'\.\d+$', '', mt.name), f]); SHEET.ask(raw[-1][4], f, px)
    if org != 'raw':
        A = np.concatenate([r[0] for r in raw]); lo, hi = A.min(0), A.max(0)
        if turn is None:   # find the thin axis and lay the model flat against a wall, thin side to the viewer
            ax = int((hi - lo).argmin()); print('  flat', name, 'thin axis', 'xyz'[ax], (hi - lo).round(2))
        k = size / (hi - lo).max() if size else 1; c = (lo + hi) / 2; o0 = [c[0], c[1], lo[2]] if org == 'base' else [c[0], hi[1], hi[2]] if org == 'hook' else c
        for r in raw: r[0] = (r[0] - o0) * k
    for r in raw: r[0] = np.c_[r[0][:, 0], r[0][:, 2], -r[0][:, 1]]; r[1] = np.c_[r[1][:, 0], r[1][:, 2], -r[1][:, 1]]
    return raw
def finish(raws):
    """after the sheet is laid out: final parts with sheet coordinates and per-vertex metal"""
    out = {}
    for name, raw in raws.items():
        out[name] = L = []
        for p, n, u, t, key, f in raw:
            uu = u - np.floor(u.min(0) + 1e-4) if (u.min() < -.01 or u.max() > 1.01) else u; me = np.zeros(len(p))
            if 'metal' in f: a = rd(f['metal']); h, w = a.shape[:2]; me = a[np.clip(((1 - uu[:, 1]) * h).astype(int), 0, h - 1), np.clip((uu[:, 0] * w).astype(int), 0, w - 1), 0]
            L.append(dict(p=p.astype(np.float32), n=n.astype(np.float32), u=SHEET.uv(key, uu), t=t, vme=me, mat=dict(atlas=True, cut='alpha' in f, two='alpha' in f)))
    return out
