"""Makes the people: visitors and teachers, each in six poses, from the list in people_list.py. Needs the MPFB add-on for Blender and MakeHuman's asset packs unpacked in one folder (see README).
   MH=/path/to/packs BLENDER_USER_RESOURCES=/path/to/blender/user [OUT=/where/to] blender -b -P people.py -- [maya,walter | all]
   Everything is worked out in feet with the figure looking towards -y; 'out' is x to their left, y ahead, z up. The saved shapes are y up, looking towards -z, like the chairs."""
import bpy, os, sys, math, gzip, numpy as np; from mathutils import Matrix, Vector; from mathutils.bvhtree import BVHTree; from mathutils.kdtree import KDTree
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); import people_list as L, importlib; importlib.reload(L)
X = os.environ['MH']; OUT = os.environ.get('OUT', HERE + '/cache/people/look'); os.makedirs(OUT, exist_ok=True)
arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['all']; ids = list(L.P) if arg[0] == 'all' else arg[0].split(',')
bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
from bl_ext.user_default.mpfb.services.humanservice import HumanService as HS; from bl_ext.user_default.mpfb.services.targetservice import TargetService as TS; from bl_ext.user_default.mpfb.services.locationservice import LocationService as LS
UNITS = LS.get_mpfb_data('targets')
# the chair and the table (folding.py): top of the cushion, front of the cushion, back rest; height of the table top, how far its edge is ahead of the chair, and of someone standing at it
SEAT, LIP, BACK, TOP, EDGE, NEAR = 1.60, .86, .60, 2.46, .625, .62
DESK, KEYS = 1.73, 2.535   # the cushion of the tan office chair, the keyboard on the desk in front of it
POSES = ('stand', 'stand_point', 'stand_table', 'sit', 'sit_point', 'sit_table')
lerp = lambda a, b, t: a + (b - a) * t; clamp = lambda v, a, b: max(a, min(b, v))

# ------------------------------------------------ the body and what it wears ------------------------------------------------
def find(p, ext): d = f'{X}/{p}'; f = [q for q in sorted(os.listdir(d)) if q.endswith(ext)]; assert f, (p, ext); return f'{d}/{f[0]}'
def mat_of(path):   # the pictures a material uses
    r = {}
    for l in open(path, errors='replace'):
        q = l.split()
        if len(q) > 1 and q[0] in ('diffuseTexture', 'normalmapTexture', 'aomapTexture'): f = os.path.dirname(path) + '/' + ' '.join(q[1:]); r[q[0][:3]] = f if os.path.exists(f) else os.path.dirname(path) + '/' + os.path.basename(f)
    return {k: v for k, v in r.items() if os.path.exists(v)}
def build(p, face=None):   # face: another expression, {unit: amount}, instead of the usual closed smile
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for c in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.armatures): [c.remove(q) for q in list(c)]
    a = p['age']; m = TS.get_default_macro_info_dict(); g = 1. if p['sex'] == 'm' else 0.
    m.update(gender=g, age=.5 + (a - 25) / 65 * .5 if a > 25 else .1875 + (a - 12) / 13 * .3125, muscle=p['muscle'], weight=p['heavy'], proportions=p['prop'], cupsize=p['cup'], firmness=clamp(.75 - (a - 20) / 90, .2, .8), height=clamp(.5 + (p['tall'] - (69 if g else 64)) / 22, .1, .95)); m['race'] = dict(zip(('asian', 'caucasian', 'african'), p['race']))
    b = HS.create_human(macro_detail_dict=m); rng = np.random.default_rng(p['seed'] * 7 + 3)
    def add(path, v): TS.load_target(b, f'{UNITS}/{path}.target.gz', weight=v)
    # small differences, so no two faces are alike
    for part, lo, hi in (('nose/nose-scale-horiz', 'decr', 'incr'), ('nose/nose-hump', 'decr', 'incr'), ('nose/nose-scale-vert', 'decr', 'incr'), ('nose/nose-point', 'down', 'up'), ('chin/chin-width', 'decr', 'incr'), ('chin/chin-height', 'decr', 'incr'), ('head/head-fat', 'decr', 'incr'), ('mouth/mouth-scale-horiz', 'decr', 'incr'), ('head/head-scale-horiz', 'decr', 'incr')):
        v = p['face'].get(part.split('/')[1], float(rng.uniform(-.42, .42))); add(f'{part}-{hi if v > 0 else lo}', abs(v))
    for k, v in p['face'].items():
        if '/' in k: add(k, v)
    U = 'expression/units/' + ('caucasian', 'asian', 'african')[int(np.argmax([p['race'][1], p['race'][0], p['race'][2]]))] + '/'
    usual = (('mouth-corner-puller', p['smile']), ('mouth-parling', 0), ('eye-left-slit', p['smile'] * .25), ('eye-right-slit', p['smile'] * .25), ('eyebrows-left-up', .12), ('eyebrows-right-up', .12))
    for k, v in (face.items() if face else usual):
        if v: add(k if '/' in k else U + k, v)
    HS.set_character_skin(find(p['skin'], '.mhmat'), b, skin_type='MAKESKIN'); rig = HS.add_builtin_rig(b, 'default'); parts = {'skin': (b, dict(tex=mat_of(find(p['skin'], '.mhmat')), tint=p['tint']))}
    def put(key, path, t, **k): o = HS.add_mhclo_asset(find(path, '.mhclo'), b, asset_type=t, subdiv_levels=0, material_type='MAKESKIN'); mm = [l.split(None, 1)[1].strip() for l in open(find(path, '.mhclo'), errors='replace') if l.startswith('material ')]; parts[key] = (o, dict(tex=mat_of(f'{X}/{path}/{mm[0]}'), **k)); return o
    put('eyes', 'system/eyes/high-poly', 'Eyes'); parts['eyes'][1]['tex'] = dict(dif=f"{X}/system/eyes/materials/{p['eyes']}_eye.png")
    put('brows', f"system/eyebrows/eyebrow{p['brows']:03d}", 'Eyebrows', hair=True, colour=p.get('browcol', p['haircol'] if p['age'] < 60 else 0x8c8780))
    if p['sex'] == 'f': put('lashes', 'system/eyelashes/eyelashes01', 'Eyelashes', hair=True)
    if p.get('grin'):   # the upper teeth, for an open smile: a little larger and further forward there, so they fill it; tucked away behind the lips otherwise
        import bmesh; me = put('teeth', 'system/teeth/teeth_base', 'Teeth').data; bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); g = b.vertex_groups['helper-upper-teeth'].index; up = {v.index for v in b.data.vertices if any(q.group == g for q in v.groups)}
        q = [l.split() for l in open(find('system/teeth/teeth_base', '.mhclo'), errors='replace')]; q = [l for l in q[next(i for i, l in enumerate(q) if l[:1] == ['verts']) + 1:] if len(l) in (1, 9) and l[0].isdigit()]; assert len(q) == len(bm.verts), (len(q), len(bm.verts)); low = [bm.verts[i] for i, l in enumerate(q) if int(l[0]) not in up]
        bmesh.ops.delete(bm, geom=low, context='VERTS'); (tf, td, tz, tall) = p['grin']['teeth'] if face else (-.002, 0, 1, 1); c = sum((v.co for v in bm.verts), Vector()) / len(bm.verts)
        for v in bm.verts: q = (v.co - c) * tz; q.z *= tall; v.co = c + q + Vector((0, -tf, -td))
        bm.to_mesh(me); bm.free()
    if p['hair']: put('hair', p['hair'], 'Hair', hair=True, colour=p['haircol'], salt=p.get('salt'))
    if p['beard']: put('beard', p['beard'], 'Hair', hair=True, colour=p.get('beardcol', p['haircol']))
    for i, (path, col, pat) in enumerate(p['wear'] + [(q[0], q[1], None) for q in p['extra']]): put(('w%d_' % i) + path.split('/')[-1], path, 'Clothes', colour=col, pat=pat, glass='glasses' in path, shoe='shoes0' in path or 'boots' in path)
    return b, rig, parts

LESS = dict(skin=8000, eyes=600, teeth=2600, brows=200, lashes=240, hair=5200, beard=1500, shoe=1500, glass=700, cloth=5200)
def plain(parts):   # the points of every piece as they lie before posing
    for o, _ in parts.values(): [setattr(q, 'show_viewport', False) for q in o.modifiers if q.type in ('ARMATURE', 'SUBSURF')]
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); r = {}
    for k, (o, _) in parts.items(): e = o.evaluated_get(dg); r[k] = verts(o, e.to_mesh()); e.to_mesh_clear()
    return r
def mouth(res, open_):   # the points of the head for the open smile, or for the usual closed one
    for o, _ in res.values():
        me = o.data
        if 'shut' not in me.attributes: continue
        d, c = np.empty(len(me.vertices) * 3, np.float32), np.empty(len(me.vertices) * 3, np.float32); me.attributes['shut'].data.foreach_get('vector', d); me.attributes['wide'].data.foreach_get('vector', c); me.vertices.foreach_set('co', c if open_ else c + d); me.update(); o.update_tag()
    bpy.context.view_layer.update()
def stitch(o, gap):
    """joins the loose panels of a garment (pockets, hems) where their edges meet, so they cannot come apart when the body bends"""
    import bmesh
    V = verts(o); bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); lab = np.arange(len(V)); E = np.array([e.vertices[:] for e in o.data.edges])
    while True:
        m, old = np.minimum(lab[E[:, 0]], lab[E[:, 1]]), lab.copy(); np.minimum.at(lab, E[:, 0], m); np.minimum.at(lab, E[:, 1], m)
        if (old == lab).all(): break
    rim = [v.index for v in bm.verts if v.is_boundary]; kd = KDTree(max(1, len(rim))); [kd.insert(V[i].tolist(), i) for i in rim]; kd.balance(); to, kept = {}, set()
    for d, i, j in sorted((d, i, j) for i in rim for _, j, d in kd.find_range(V[i].tolist(), gap) if lab[i] > lab[j]):
        if i not in to and j not in to and i not in kept: to[i] = j; kept.add(j)
    bmesh.ops.weld_verts(bm, targetmap={bm.verts[i]: bm.verts[j] for i, j in to.items()}); bm.to_mesh(o.data); bm.free(); o.data.update()
def settle(b, rig, parts, shut=None):
    """turns every piece into a plain mesh with bone weights: hidden skin gone, shapes fixed, fewer triangles, then hung on the skeleton again"""
    res = {}; dg = bpy.context.evaluated_depsgraph_get()
    for k, (o, inf) in parts.items():
        for q in o.modifiers:
            if q.type in ('ARMATURE', 'SUBSURF'): q.show_viewport = False
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    for k, (o, inf) in parts.items():
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); n = bpy.data.objects.new('p_' + k, me); n.matrix_world = o.matrix_world.copy(); bpy.context.scene.collection.objects.link(n)
        if not n.vertex_groups: [n.vertex_groups.new(name=g.name) for g in o.vertex_groups]
        full = (verts(n), tree_of(n), [f.vertices[:] for f in me.polygons]) if shut else None
        if k[0] == 'w' and not inf.get('shoe') and not inf.get('glass'): stitch(n, .0055 if 'polo' in k else .0004)
        me.shade_smooth(); lim = LESS['shoe' if inf.get('shoe') else 'glass' if inf.get('glass') else k if k in LESS else 'cloth']; t = sum(len(f.vertices) - 2 for f in me.polygons)
        if 'w' == k[0] and not inf.get('shoe') and not inf.get('glass') and t < 3000: s = n.modifiers.new('s', 'SUBSURF'); s.levels = 1; s.uv_smooth = 'NONE'; t *= 4
        if t > lim * 1.05: d = n.modifiers.new('d', 'DECIMATE'); d.ratio = lim / t
        if n.modifiers: bpy.context.view_layer.update(); dg2 = bpy.context.evaluated_depsgraph_get(); me2 = bpy.data.meshes.new_from_object(n.evaluated_get(dg2), preserve_all_data_layers=True, depsgraph=dg2); n.modifiers.clear(); n.data = me2; me2.shade_smooth()
        if shut and np.abs(shut[k] - full[0]).max() > 1e-5:   # how far each point moves when the mouth closes, read from the finest shape, where the lips are apart
            from mathutils.interpolate import poly_3d_calc; V, T_, F_ = full; D = shut[k] - V; d = []
            for v in verts(n).tolist(): co, _, i, _ = T_.find_nearest(v); w = poly_3d_calc([Vector(V[j].tolist()) for j in F_[i]], co); d.append(sum(D[j] * a for j, a in zip(F_[i], w)))
            n.data.attributes.new('shut', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.array(d, np.float32).ravel())
        res[k] = (n, inf)
    for o, _ in parts.values(): o.hide_viewport = True
    tuck(res, rig)
    for n, _ in res.values():
        if 'shut' in n.data.attributes: n.data.attributes.new('wide', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', verts(n).ravel())
    mouth(res, False)
    for k, (n, inf) in res.items():
        a = n.modifiers.new('a', 'ARMATURE'); a.object = rig; a.use_deform_preserve_volume = False
        if k == 'skin' or (k[0] == 'w' and not inf.get('glass') and not inf.get('shoe')): c = n.modifiers.new('c', 'CORRECTIVE_SMOOTH'); c.factor = .5; c.iterations = 12; c.smooth_type = 'LENGTH_WEIGHTED'; c.rest_source = 'ORCO'
    for o, _ in parts.values(): bpy.data.objects.remove(o)
    return res
def verts(o, me=None): me = me or o.data; c = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', c); M = np.array(o.matrix_world); return c.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
def tree_of(o): V = verts(o); return BVHTree.FromPolygons(V.tolist(), [f.vertices[:] for f in o.data.polygons])
KEEP = .024   # how far clothes go on under the hem of what is worn over them, in metres
def tuck(res, rig):
    """takes away what an outer piece of clothing covers, except near its edges, and draws what is left there in a little, so nothing shows through"""
    import bmesh
    L_ = [k for k in res if k[0] == 'w' and not res[k][1].get('glass')]; order = ['skin'] + [k for k in L_ if res[k][1].get('shoe')] + [k for k in L_ if not res[k][1].get('shoe')]
    res['skin'][1]['order'] = order; BT = None
    for i, k in enumerate(order):
        o = res[k][0]; me = o.data; V = verts(o); N = np.array([v.normal[:] for v in me.vertices]); BT = BT if i else tree_of(o); cov = np.zeros(len(V), np.int32)
        neck = rig.data.bones['neck01'].head_local.z
        for q in order[i + 1:]:
            if k != 'skin': N = np.array([BT.find_nearest(v)[1][:] for v in V.tolist()])   # straight out from the body, so belts and hems count as covered too
            T = tree_of(res[q][0]); cov[np.array([T.ray_cast(Vector((v + n * r).tolist()), Vector((-n).tolist()), r + (.05 if k == 'skin' else .12))[0] is not None for v, n, r in zip(V, N, np.where(V[:, 2] > neck, .04, .12))])] |= 1 << order.index(q)
        near = cov > 0; E = np.array([e.vertices[:] for e in me.edges]); E = E[~near[E].any(1)]; lab = np.arange(len(V))   # a few loose points in a crease do not make an opening
        for _ in range(60): m = np.minimum(lab[E[:, 0]], lab[E[:, 1]]); np.minimum.at(lab, E[:, 0], m); np.minimum.at(lab, E[:, 1], m)
        n_ = np.bincount(lab, minlength=len(V))[lab]; small = ~near & (n_ < 14); near |= small if i < len(order) - 1 else False; cov[small] = cov.max() if len(cov) else 0; open_ = np.nonzero(~near)[0]; kd = KDTree(max(1, len(open_))); [kd.insert(V[j].tolist(), int(j)) for j in open_]; kd.balance(); hid = near & np.array([not len(open_) or kd.find(v)[2] > (.035 if k == 'skin' else KEEP) for v in V.tolist()])
        if k != 'skin' and near.any():   # belt loops and buckles go when the shirt hangs over them
            E = np.array([e.vertices[:] for e in me.edges]); lab = np.arange(len(V))
            for _ in range(400):
                m = np.minimum(lab[E[:, 0]], lab[E[:, 1]]); old = lab.copy(); np.minimum.at(lab, E[:, 0], m); np.minimum.at(lab, E[:, 1], m)
                if (old == lab).all(): break
            for l in np.unique(lab):
                w = lab == l
                if w.sum() < len(V) * .09 and near[w].mean() > .3:   # but not a pocket or a panel, which has nothing under it
                    rest = [f.vertices[:] for f in me.polygons if not w[f.vertices[0]]]; R_ = BVHTree.FromPolygons(V.tolist(), rest); J = np.nonzero(w)[0]; C = V[J].mean(0)
                    lies = np.mean([R_.ray_cast(Vector((V[j] * .7 + C * .3 + N[j] * .015).tolist()), Vector((-N[j]).tolist()), .05)[0] is not None for j in J])
                    if lies > .6 or near[w].all() or np.ptp(V[J], 0).max() < .075: hid |= w
                    else: q = w & small; near[q] = hid[q] = False; cov[q] = 0   # and its edge stays where the edge of the opening is
        if res[k][1].get('pat') == 'bib': hid |= (V[:, 2] < neck - .26) | (np.abs(V[:, 0]) > .17)   # only what shows at the neck of the jumper over it
        me.attributes.new('cov', 'INT', 'POINT').data.foreach_set('value', cov); bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); gone = [f for f in bm.faces if all(hid[v.index] for v in f.verts)]
        for j in np.nonzero(near)[0]: bm.verts[j].co -= bm.verts[j].normal * (.008 if k != 'skin' else .003)
        bmesh.ops.delete(bm, geom=gone, context='FACES'); bm.to_mesh(me); bm.free(); me.update(); print('  ', k, 'hidden', len(gone), 'left', len(me.polygons))

# ------------------------------------------------ posing ------------------------------------------------
class Figure:
    def __init__(s, rig, res, tall, p):
        s.rig, s.res, s.B, s.p = rig, res, rig.pose.bones, p; V = np.concatenate([verts(o) for k, (o, _) in res.items() if k not in ('hair', 'beard')]); s.z0 = float(V[:, 2].min()); s.k = tall / 12 / float(verts(res['skin'][0])[:, 2].max() - s.z0); s.upd()   # k: feet for each metre
        s.home = s.at('root'); s.knuckle = {q: (s.dir(f'wrist.{q}', f'finger3-1.{q}'), (s.head(f'finger2-1.{q}') - s.head(f'finger5-1.{q}')).normalized()) for q in 'LR'}; s.ankle = s.head('foot.L').z - s.z0; s.sole = {q: s.head(f'toe1-1.{q}') - s.head(f'foot.{q}') for q in 'LR'}
        s.girth = float(np.percentile(np.abs(np.concatenate([verts(o) for k, (o, i) in res.items() if k[0] == 'w' and not i.get('glass')])[:, 0][lambda V=None: slice(None)] if False else np.abs(verts(res['skin'][0])[:, 0])), 50))
    upd = lambda s: bpy.context.view_layer.update(); head = lambda s, b: s.B[b].head.copy(); at = head; dir = lambda s, a, b: (s.head(b) - s.head(a)).normalized()
    P = lambda s, x, f, z: Vector((x, -f, z)) / s.k + Vector((0, 0, s.z0))              # feet: x to their left, f ahead, z above the floor
    F = lambda s, v: (v.x * s.k, -v.y * s.k, (v.z - s.z0) * s.k)
    def reset(s): [setattr(b, 'matrix_basis', Matrix()) for b in s.B]; s.upd()
    def turn(s, b, M, piv=None): b = s.B[b]; h = Matrix.Translation(piv or b.head); b.matrix = h @ M.to_4x4() @ h.inverted() @ b.matrix; s.upd()
    def rot(s, b, ang, ax): s.turn(b, Matrix.Rotation(ang, 3, Vector(ax)))
    def aim(s, a, c, d, twist=0): d = Vector(d).normalized(); s.turn(a, Matrix.Rotation(twist, 3, d) @ s.dir(a, c).rotation_difference(d).to_matrix())
    def move(s, d): b = s.B['root']; b.matrix = Matrix.Translation(d) @ b.matrix; s.upd()
    def limb(s, a, b, c, goal, pole, roll=None):
        """two bones reach for a goal, the joint between them points towards the pole. roll: (which way the lower part folded at rest)"""
        A, Bp, C = s.head(a), s.head(b), s.head(c); l1, l2 = (Bp - A).length, (C - Bp).length; d = goal - A; D = clamp(d.length, abs(l1 - l2) + .01, (l1 + l2) * .999); u = d.normalized(); x = (l1 * l1 - l2 * l2 + D * D) / (2 * D); h = math.sqrt(max(0, l1 * l1 - x * x)); q = Vector(pole); q = (q - u * q.dot(u)).normalized(); K = A + u * x + q * h
        f0 = roll and (Vector(roll) - s.dir(a, b) * Vector(roll).dot(s.dir(a, b))); R = s.dir(a, b).rotation_difference((K - A).normalized()).to_matrix(); s.turn(a, R)
        if roll:   # turn the upper part about itself so the joint folds the way it is built to
            ax = (K - A).normalized(); want = (A + u * D - K); want -= ax * want.dot(ax); have = R @ f0
            if want.length > .02: t = math.atan2(have.cross(want).dot(ax), have.dot(want)); s.turn(a, Matrix.Rotation(t, 3, ax))
        s.aim(b, c, A + u * D - s.head(b)); return K
    def spine(s, lean=0, side=0, twist=0, low=1.):
        for i, w in zip((5, 4, 3, 2, 1), (.30 * low, .25, .2, .15, .1)): b = f'spine0{i}'; s.rot(b, lean * w, (1, 0, 0)); s.rot(b, side * w, (0, 1, 0)); s.rot(b, twist * w, (0, 0, 1))
    def gaze(s, d, much=.9):   # the head turns towards a direction, the neck takes a third
        f = s.face(); d = Vector(d).normalized(); q = f.rotation_difference(d); ax, an = q.to_axis_angle(); an = clamp(an * much, -1.15, 1.15)
        for b, w in (('neck01', .15), ('neck02', .15), ('neck03', .15), ('head', .55)): s.turn(b, Matrix.Rotation(an * w, 3, ax))
        f = s.face(); up = s.dir('neck03', 'head'); r = s.B['head'].matrix.to_3x3() @ s.level[1]; tilt = math.atan2(r.z, math.hypot(r.x, r.y)); s.turn('head', Matrix.Rotation(-tilt * -.9 if False else 0, 3, f))
    def face(s): return (s.B['head'].matrix.to_3x3() @ s.level[0]).normalized()
    def rest_face(s): M = s.B['head'].matrix.to_3x3().inverted(); s.level = (M @ Vector((0, -1, 0)), M @ Vector((1, 0, 0)))
    def hand(s, q, d, up, limit=1.5):
        """fingers point along d, the back of the hand looks along up; half of the turn is made by the forearm"""
        k = 1 if q == 'L' else -1; w = f'wrist.{q}'; f, e = s.dir(w, f'finger3-1.{q}'), (s.head(f'finger2-1.{q}') - s.head(f'finger5-1.{q}')).normalized(); n = e.cross(f).normalized() * k; e = f.cross(n)
        d, up = Vector(d).normalized(), Vector(up); up = (up - d * up.dot(d)).normalized(); M = Matrix((d, up, d.cross(up))).transposed() @ Matrix((f, n, f.cross(n))).transposed().inverted(); ax = s.dir(f'lowerarm01.{q}', w); q4 = M.to_quaternion(); q4 = -q4 if q4.w < 0 else q4; tw = 2 * math.atan2(Vector((q4.x, q4.y, q4.z)).dot(ax), q4.w); s.turn(f'lowerarm02.{q}', Matrix.Rotation(tw * .55, 3, ax)); s.turn(f'lowerarm01.{q}', Matrix.Rotation(tw * .25, 3, ax))
        f, e = s.dir(w, f'finger3-1.{q}'), (s.head(f'finger2-1.{q}') - s.head(f'finger5-1.{q}')).normalized(); n = e.cross(f).normalized() * k; s.turn(w, Matrix((d, up, d.cross(up))).transposed() @ Matrix((f, n, f.cross(n))).transposed().inverted())
    def curl(s, q, bend, thumb=0, spread=.8):
        """bend: how far each finger (2 = index .. 5) folds at its three joints"""
        k = 1 if q == 'L' else -1; D = lambda i: s.dir(f'finger{i}-1.{q}', f'finger{i}-2.{q}'); mid = D(3)
        for i, w in ((2, .6), (4, .8), (5, .85)): d = D(i); ax = d.cross(mid); s.turn(f'finger{i}-1.{q}', Matrix.Rotation(d.angle(mid) * w * spread, 3, ax.normalized())) if ax.length > 1e-4 else None
        for i in (2, 3, 4, 5):
            for j in (1, 2, 3): e = (s.head(f'finger2-1.{q}') - s.head(f'finger5-1.{q}')).normalized(); v = bend[i - 2]; s.turn(f'finger{i}-{j}.{q}', Matrix.Rotation(-k * (v[j - 1] if isinstance(v, tuple) else v * (1, 1.15, .8)[j - 1]), 3, e))
        # the thumb: beside the hand for a flat palm (thumb = 0), across the folded fingers for pointing (1)
        f = s.dir(f'wrist.{q}', f'finger3-1.{q}'); e = (s.head(f'finger2-1.{q}') - s.head(f'finger5-1.{q}')).normalized(); n = e.cross(f).normalized() * k; aim = lambda a, b, F_, E_, N_: s.aim(f'finger1-{a}.{q}', f'finger1-{b}.{q}', f * F_ + e * E_ + n * N_)
        if thumb: aim(1, 2, .75, .45, -.45); aim(2, 3, .8, -.1, -.6); s.turn(f'finger1-3.{q}', Matrix.Rotation(-k * .5, 3, n))
        else: aim(1, 2, .70, .62, -.22); aim(2, 3, .86, .42, -.10); s.turn(f'finger1-3.{q}', Matrix.Rotation(k * .12, 3, n) if False else Matrix())
    def shoulder(s, q, up=0, fwd=0): k = 1 if q == 'L' else -1; s.rot(f'clavicle.{q}', -k * up, (0, 1, 0)); s.rot(f'clavicle.{q}', -k * fwd, (0, 0, 1))
    def foot(s, q, yaw, pitch=0):   # flat on the floor, toes turned out by yaw; pitch > 0 lifts the heel
        k = 1 if q == 'L' else -1; d0 = s.sole[q]; flat = math.hypot(d0.x, d0.y); drop = math.atan2(-d0.z, flat) + pitch; d = Vector((k * math.sin(yaw) * math.cos(drop), -math.cos(yaw) * math.cos(drop), -math.sin(drop))); s.aim(f'foot.{q}', f'toe1-1.{q}', d)
        if pitch: s.aim(f'toe1-1.{q}', f'toe1-2.{q}', Vector((k * math.sin(yaw), -math.cos(yaw), -.02)))
    def leg(s, q, x, f, yaw, pole=(0, -1, .2), lift=0, pitch=0): g = s.P(x, f, 0); g.z += s.ankle + lift / s.k; K = s.limb(f'upperleg01.{q}', f'lowerleg01.{q}', f'foot.{q}', g, pole); s.foot(q, yaw, pitch); return K
    def now(s, keys=None):   # where everything is, in feet, with the figure's own axes
        dg = bpy.context.evaluated_depsgraph_get(); r = {}
        for k, (o, i) in s.res.items():
            if keys and not keys(k, i): continue
            e = o.evaluated_get(dg); me = e.to_mesh(); V = verts(o, me); r[k] = np.c_[V[:, 0] * s.k, -V[:, 1] * s.k, (V[:, 2] - s.z0) * s.k]; e.to_mesh_clear()
        return r
    cloth = staticmethod(lambda k, i: k == 'skin' or (k[0] == 'w' and not i.get('glass') and not i.get('shoe')))

    # ---------- the six poses; j: small personal differences ----------
    def arms_down(s, q, j):
        k = 1 if q == 'L' else -1; w = s.wide; s.shoulder(q, -.04); sh = s.F(s.head(f'upperarm01.{q}')); lu = (s.head(f'lowerarm01.{q}') - s.head(f'upperarm01.{q}')).length * s.k; ll = (s.head(f'wrist.{q}') - s.head(f'lowerarm01.{q}')).length * s.k; L_ = (lu + ll) * .985
        x = max(sh[0] * k + .10 + w * .35 + j[0] * .04, s.hipx + .16); g = s.P(k * x, sh[1] + .10 + j[1] * .08, sh[2] - math.sqrt(max(.1, L_ ** 2 - (x - sh[0] * k) ** 2 - .01))); s.limb(f'upperarm01.{q}', f'lowerarm01.{q}', f'wrist.{q}', g, (k * .55, 1, 0), roll=(0, -1, 0)); s.hand(q, (-k * .02, -.22, -1), (k, -.25 - .1 * j[2], 0)); s.curl(q, (.22, .27, .32, .38), .35)
    def palms(s, q, x, f, turn, top, up=(0, 0, 1), elbow=None, bend=.1):
        """a hand laid on something: wrist over (x, f), fingers turned by 'turn' inwards, touching height 'top'"""
        k = 1 if q == 'L' else -1; h = .11
        for i in range(3):
            g = s.P(k * x, f, top + h); s.limb(f'upperarm01.{q}', f'lowerarm01.{q}', f'wrist.{q}', g, elbow or (k * .75, .7, -.75), roll=(0, -1, 0)); d = Vector((-k * math.sin(turn), -math.cos(turn), 0)); u = Vector(up); d -= u * d.dot(u) / u.length_squared; s.hand(q, d, u)
            if i == 0: s.curl(q, (bend, bend, bend * 1.1, bend * 1.3), .12, spread=.45)
            V = s.now(lambda k_, _: k_ == 'skin')['skin']; w = np.array(s.F(s.head(f'wrist.{q}'))); m = s.F(s.head(f'finger3-1.{q}')); c = (w + np.array(m)) / 2; near = V[np.linalg.norm(V - c, axis=1) < .42]
            # height above the surface, which may slope
            u_ = np.array([u.x, -u.y, u.z]) / u.length; base = np.array([k * x, f, top]); lo = ((near - base) @ u_).min(); h += .006 - lo / max(.4, u_[2])
    def point(s, q, d, bent=.12):
        k = 1 if q == 'L' else -1; d = Vector(d).normalized(); up = max(0, d.z + .15); s.shoulder(q, .10 + up * .35, .12); A = s.head(f'upperarm01.{q}'); r = (s.head(f'lowerarm01.{q}') - A).length + (s.head(f'wrist.{q}') - s.head(f'lowerarm01.{q}')).length; s.limb(f'upperarm01.{q}', f'lowerarm01.{q}', f'wrist.{q}', A + d * r * (1 - bent), (k * .7, .1, -1), roll=(0, -1, 0)); s.hand(q, d + Vector((0, 0, .03)), Vector((k * .55, 0, 1))); s.curl(q, ((.04, .05, .03), (1.15, 1.45, .8), (1.25, 1.5, .85), (1.3, 1.5, .85)), .9)
    def pose(s, n):
        high = DESK if n.startswith('desk') else SEAT; n = dict(desk='sit_table', desk_sit='sit', desk_point='sit_point').get(n, n)
        s.reset(); s.rest_face(); J = np.random.default_rng(s.p['seed'] * 101 + POSES.index(n)).uniform(-1, 1, 12); T = s.p['teacher']
        V = s.now(s.cloth); A = np.concatenate(list(V.values())); s.hip = s.F(s.head('upperleg01.L')); z = s.hip[2]; mid = A[(np.abs(A[:, 2] - z) < .25) & (np.abs(A[:, 0]) < .95)]; s.hipx = float(np.percentile(np.abs(mid[:, 0]), 90)); s.wide = clamp((s.p['heavy'] - .45) * 1.4, 0, .6); s.legR = clamp(s.hipx * .36, .19, .31)
        if n.startswith('stand'):
            sw = .05 * J[0]; table = n == 'stand_table'; wide = .30 + .05 * s.wide + (.06 if table else 0)
            if table:
                lean = .20; hip = s.F(s.head('upperleg01.L'))
                for i in range(9):   # bends forward until the arms reach the table almost straight
                    s.reset(); s.move(Vector((0, (.12 + lean * .22) / s.k, -.05 / s.k))); s.rot('root', lean * .62, (1, 0, 0)); s.spine(lean * .7); sh = s.F(s.head('upperarm01.L')); r = ((s.head('lowerarm01.L') - s.head('upperarm01.L')).length + (s.head('wrist.L') - s.head('lowerarm01.L')).length) * s.k; g = (.62, NEAR + .20, TOP + .12); d = math.dist(sh, g); lean = clamp(lean + (d - r * .965) * .6, .02, .85)
                for q, k in (('L', 1), ('R', -1)): s.leg(q, k * (wide + .02), -.02 + .14 * k * (1 if J[1] > 0 else -1), .22 + .06 * J[2])
                for q in 'LR': s.palms(q, .62 + .04 * J[3 if q == 'L' else 4], NEAR + .20, .15 + .1 * J[5], TOP, elbow=((1 if q == 'L' else -1) * 1., .35, -.1), bend=.06)
                s.gaze((.22 * J[6], -1, -.16)); return
            s.move(Vector((sw / s.k, 0, -.012 / s.k))); s.rot('root', sw * .5, (0, 1, 0)); s.spine(.02, -sw * .9)
            for q, k in (('L', 1), ('R', -1)): s.leg(q, k * wide, .05 * k * J[1], .20 + .08 * J[2])
            if n == 'stand': [s.arms_down(q, J[3 + 3 * i:]) for i, q in enumerate('LR')]; s.gaze((.16 * J[9], -1, .0 + .03 * J[10])); return
            d = (-.78, -.50, .58) if T else (-.50, -.80, .68); s.spine(-.03, 0, -.22 if T else -.14); s.arms_down('L', J[3:]); s.point('R', d); s.gaze((-.30 if T else -.42, -1, (.10 if T else .36)), .85); return
        # sitting: hips on the cushion, back near the back rest; for the table they come forward a little
        lean = dict(sit=-.10, sit_point=.02, sit_table=.16)[n]; hipz = high + .30; hipy = -.10
        def seat():
            s.reset(); s.rot('root', -.16 + max(0, lean) * .6, (1, 0, 0)); H_ = s.F((s.head('upperleg01.L') + s.head('upperleg01.R')) / 2); s.move(Vector((-H_[0], H_[1] - hipy, hipz - H_[2])) / s.k); s.spine(.16 + lean, 0, -.10 if n == 'sit_point' else 0)
            thigh = (s.head('lowerleg01.L') - s.head('upperleg01.L')).length * s.k; shin = (s.head('foot.L') - s.head('lowerleg01.L')).length * s.k; an = s.ankle * s.k; s.K = {}
            for q, k in (('L', 1), ('R', -1)):
                kneez = max(an + shin * .985, high + s.legR * .42 - .02); hang = max(0, kneez - an - shin * .985); f = -s.F(s.head('upperleg01.' + q))[1] * 0 + s.F(s.head('upperleg01.' + q))[1] + thigh * math.cos(math.asin(clamp((kneez - hipz) / thigh, -.9, .9))) - .02 + .10 * J[1 if q == 'L' else 2] - .05 * (n == 'sit_table'); s.K[q] = s.leg(q, k * (.30 + .10 * s.wide + .03 * J[3]), f, .14 + .08 * J[4], (k * .10, -.35, 1), lift=hang, pitch=math.asin(min(.75, (hang + .012) / .40)) if hang > .01 else 0)
        for i in range(3):
            seat(); V = np.concatenate(list(s.now(s.cloth).values())); c = V[(np.abs(V[:, 0]) < .55) & (V[:, 1] < .30) & (V[:, 1] > -.45) & (V[:, 2] < hipz + .1) & (V[:, 2] > hipz - .75)]; b = V[(np.abs(V[:, 0]) < .5) & (V[:, 2] > 1.95) & (V[:, 2] < 2.75)]
            lo = np.percentile(c[:, 2], 1.); back = -b[:, 1].min(); hipz += high - lo; hipy += (back - BACK) if n != 'sit_table' else (back - BACK + .12)
        for q, k in (('L', 1), ('R', -1)):
            i = 5 if q == 'L' else 7
            if n == 'sit_point' and q == 'R': continue
            if n != 'sit_table':   # on the lap
                hp, kn = Vector(s.F(s.head('upperleg01.' + q))), Vector(s.F(s.K[q])); t = .60 + .05 * J[i]; c = hp.lerp(kn, t); ax = (kn - hp).normalized(); up = Vector((k * .12, 0, 1)); up = Vector((ax.x, ax.y, ax.z)).cross(Vector((k, 0, 0))) * 1.; up = Vector((k * .15, -ax.z * .8, 1.))
                V = np.concatenate([v for v in s.now(s.cloth).values()]); m = V[(np.abs(V[:, 0] - (c.x - k * .03)) < .10) & (np.abs(V[:, 1] - c.y) < .12) & (V[:, 2] < c.z + .5)]; top = float(m[:, 2].max()) if len(m) else c.z + s.legR
                s.shoulder(q, 0, .05); s.palms(q, abs(c.x) - .03, c.y - .12, .30 + .1 * J[i + 1], top - .01, up=(up.x, -up.y, up.z), elbow=(k * (.45 + .5 * s.wide), .9, -.5), bend=.20)
            elif high != SEAT: s.shoulder(q, .0, .10); s.palms(q, .33, EDGE + .49, .16, KEYS, elbow=(k * .75, .7, -.8), bend=.30)   # fingers on the middle row of the keyboard
            else: s.shoulder(q, .03, .10); s.palms(q, .50 + .05 * J[i], EDGE + .30 + .06 * J[i + 1], .50 + .12 * J[i + 1], TOP, elbow=(k * (.8 + .3 * s.wide), .55, -.6), bend=.13)
        if n == 'sit_point': s.point('R', (-.42, -.80, .82), .14); s.gaze((-.36, -1, .46), .85)
        elif n == 'sit': s.gaze((.18 * J[9], -1, .04), .9)
        else: s.gaze((.25 * J[9], -1, .02 + .06 * J[10]) if high == SEAT else (.62, -1, .06), .9)   # at the desk: towards the door

# ------------------------------------------------ out: shapes for every pose, and one picture for each person ------------------------------------------------
ATLAS = int(os.environ.get('ATLAS', 2048)); FT = 3.28
def pixels(f, grey=False):
    im = bpy.data.images.load(f); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(h, w, 4)   # bottom row first, like uv
def save(a, f): h, w = a.shape[:2]; im = bpy.data.images.new('o', w, h, alpha=True); im.colorspace_settings.name = 'Non-Color'; im.alpha_mode = 'CHANNEL_PACKED'; im.pixels.foreach_set(np.clip(a, 0, 1).astype(np.float32).ravel()); im.filepath_raw = f; im.file_format = 'PNG'; im.save(); bpy.data.images.remove(im)
def sample(a, u, v):   # bilinear, wrapping round
    h, w = a.shape[:2]; x, y = u * w - .5, v * h - .5; x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = (x - x0)[..., None], (y - y0)[..., None]; g = lambda i, j: a[j % h, i % w]; return (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy
def shrink(a, k):   # averages down first when a lot smaller is wanted
    while k >= 2 and min(a.shape[:2]) > 64: a = a[:a.shape[0] // 2 * 2, :a.shape[1] // 2 * 2]; a = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4; k /= 2
    return a
rgb = lambda c: np.array([c >> 16 & 255, c >> 8 & 255, c & 255], np.float32) / 255
def plaid(kind, U, V):   # U, V in feet
    tri = lambda x: np.abs((x % 1) - .5) * 2; band = lambda x, w, e=.03: np.clip((w - np.abs((x % 1) - .5)) / e + .5, 0, 1)
    base, dark, line = {'plaid-green': (0x5d7c62, 0x22382c, 0xe4dcc0), 'plaid-blue': (0x7f9bb8, 0x24344f, 0xe9e6dc), 'plaid-red': (0xa8322c, 0x2a1b1c, 0xe8d9b8), 'plaid-sky': (0x4a8fb4, 0x20262f, 0xf1ece0)}[kind]; base, dark, line = rgb(base), rgb(dark), rgb(line); s, lw = (.2, .045) if kind == 'plaid-sky' else (.24, .02)
    a, b = band(U / s, .24)[..., None], band(V / s, .24)[..., None]; c = base * (1 - a * .5) * (1 - b * .5) + dark * (1 - (1 - a * .5) * (1 - b * .5)); l = np.maximum(band(U / s + .5, lw), band(V / s + .5, lw))[..., None]; return c * (1 - l * .7) + line * l * .7
def painted(k, inf, D, T, uv, rest, arm):
    """the picture of one piece in its own layout: colours changed, folds shaded in"""
    a = pixels(inf['tex']['dif']) if 'dif' in inf['tex'] else np.ones((256, 256, 4), np.float32) * [.8, .8, .8, 1]; a = a.astype(np.float32)
    if max(a.shape[:2]) > 2048: a = shrink(a, max(a.shape[:2]) / 2048 * 1.01)
    lum = a[..., :3] @ np.array([.3, .59, .11], np.float32); solid = a[..., 3] > .3
    if k == 'eyes': w = np.clip((a[..., :1] - a[..., 2:3]) * 3, 0, 1); a[..., :3] = a[..., :3] * (1 - w * .55) + (lum[..., None] * [1.12, .82, .60]) * w * .55   # MakeHuman's brown is close to red
    if k == 'teeth': a[..., :3] = np.clip((a[..., :3] * .55 + lum[..., None] * .45) * [1.36, 1.34, 1.29], 0, .96)
    if inf.get('hair'):
        m = float(lum[solid].mean()) if solid.any() else .5
        if inf.get('colour') is not None: c = rgb(inf['colour']); a[..., :3] = c * np.clip(.35 + .65 * lum / max(m, .02), .3, 2.6)[..., None]
        if inf.get('salt') is not None: lo, hi = np.percentile(lum[solid], (6, 80)); w = np.clip((lum - lo) / max(hi - lo, .02), 0, 1)[..., None] ** .7; a[..., :3] = (rgb(inf['salt']) * (1 - w) + rgb(inf['colour']) * w) * np.clip(.7 + .3 * lum / max(m, .02), .5, 1.5)[..., None]   # grey over dark
        a[~solid, :3] = a[solid, :3].mean(0) if solid.any() else .3
    elif k == 'skin' and inf.get('tint') is not None:   # the colour the face should have on average; everything finer stays as it was
        R = rest[T].mean(1); top = np.percentile(rest[:, 2], 99.8); f_ = (R[:, 2] > top - .19) & (R[:, 2] < top - .09); f_ &= R[:, 1] < np.percentile(R[f_, 1], 30); q = (uv[T[f_]].mean(1) % 1 * [lum.shape[1], lum.shape[0]]).astype(int); m = np.percentile(a[q[:, 1], q[:, 0], :3], 60, axis=0); a[..., :3] = np.clip(rgb(inf['tint']) * np.clip(a[..., :3] / np.maximum(m, .02), 0, 1.75) ** .9, 0, .97)
    elif inf.get('colour') is not None or inf.get('pat'):
        used = np.zeros(lum.shape, bool); q = (uv[T].mean(1) % 1 * [lum.shape[1], lum.shape[0]]).astype(int); m = float(np.median(lum[q[:, 1], q[:, 0]])); d = np.clip(lum / max(m, .03), .25, 1.9); d = 1 + (d - 1) * (.55 if m < .25 else .9)
        if inf.get('pat') in ('plain', 'bib'): d = np.clip(d, .985, 1.04); a[..., :3] = np.clip(rgb(inf['colour']) * d[..., None], 0, 1)
        elif inf.get('pat'):
            # checks follow the cut of the cloth: the shirt's own layout is its sewing pattern, upright, so one scale is all it takes
            if lum.shape[0] < 1024: q = 1024 // lum.shape[0]; a, d = np.repeat(np.repeat(a, q, 0), q, 1), np.repeat(np.repeat(d, q, 0), q, 1); lum = np.zeros(d.shape)
            R, w = rest[T], uv[T]; e1, e2 = w[:, 1] - w[:, 0], w[:, 2] - w[:, 0]; sc = math.sqrt(np.linalg.norm(np.cross(R[:, 1] - R[:, 0], R[:, 2] - R[:, 0]), axis=1).sum() / np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]).sum()) * FT
            H_, W_ = lum.shape; yy, xx = np.mgrid[0:H_, 0:W_]; a[..., :3] = np.clip(plaid(inf['pat'], ((xx + .5) / W_ - .4405) * sc, (yy + .5) / H_ * sc) * d[..., None], 0, 1)
        else: a[..., :3] = np.clip(rgb(inf['colour']) * d[..., None], 0, 1)
    if 'aom' in inf['tex'] and k != 'skin': o = pixels(inf['tex']['aom'])[..., 0]; H_, W_ = lum.shape; yy, xx = np.mgrid[0:H_, 0:W_]; a[..., :3] *= (.45 + .55 * o[yy * o.shape[0] // H_, xx * o.shape[1] // W_])[..., None]
    if inf.get('glass'): a[..., 3] = np.where((a[..., 3] < .93) | ((lum > .85) if inf.get('colour') is not None else False), .04, 1)   # clear lenses
    elif not inf.get('hair'): a[..., 3] = 1
    return a
def badge():   # the house and the three people from the Habitat logo, white
    import base64, re, tempfile; b = base64.b64decode(re.search(r'base64,([^"]+)', open(HERE + '/../blueprint/js/logo.js').read()).group(1)); f = tempfile.mktemp('.png'); open(f, 'wb').write(b); a = pixels(f); os.remove(f); h = a.shape[0]; m = np.zeros((560, 560), np.float32); q = a[h - 322:h, 0:404, 3]; m[119:119 + 322, 78:78 + 404] = q; return m
def export(p, res, f):
    rig = f.rig; parts, order = [], sorted(res, key=lambda k: (2 if k in ('brows', 'lashes') else 1 if res[k][1].get('hair') or res[k][1].get('glass') else 0, k))
    for k in order:
        o, inf = res[k]; me = o.data; me.calc_loop_triangles(); T = np.array([t.loops[:] for t in me.loop_triangles]); vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); u = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', u); u = u.reshape(-1, 2); V = verts(o)
        if k == 'eyes': T = T[~(u[T] @ [1, -1] > .78).all(1)]
        _, i, inv = np.unique(np.c_[vi, np.round(u * 8192)].astype(np.int64), axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); T = inv[T]; used = np.unique(T); lut = np.full(len(i), -1); lut[used] = np.arange(len(used)); T = lut[T]; vi, u = vi[i][used], u[i][used]
        W = np.zeros((len(me.vertices), 1), np.float32); names = {g.index: g.name for g in o.vertex_groups}
        for v in me.vertices: W[v.index] = sum(g.weight for g in v.groups if names[g.group].startswith(('upperarm', 'lowerarm'))) / max(1e-6, sum(g.weight for g in v.groups))
        q = dict(k=k, inf=inf, T=T, vi=vi, uv=u.astype(np.float64), rest=V[vi], pic=None); q['pic'] = painted(k, inf, None, T, q['uv'], q['rest'], W[vi, 0]); q['nor'] = pixels(inf['tex']['nor']) if 'nor' in inf['tex'] and k != 'skin' else None
        # islands: pieces of the layout that hang together; pictures with see-through edges stay whole
        par = np.arange(len(vi))
        if inf.get('hair') or inf.get('glass') or k == 'eyes': lab = np.zeros(len(vi), int)
        else:
            while True:
                m = par[T].min(1); new = par.copy(); [np.minimum.at(new, T[:, c], m) for c in range(3)]; new = new[new]
                if (new == par).all(): break
                par = new
            _, lab = np.unique(par, return_inverse=True); lab = lab.reshape(-1)
        q['lab'] = lab; parts.append(q)
    if p['teacher']:   # the badge lies on the shirt, on the left of the chest, and moves with it
        q = next(q for q in parts if 'polo' in q['k']); R = q['rest']; ft = f.k; sh = R[np.abs(R[:, 0]) * ft < .45][:, 2].max(); c = np.array([.33, (sh - f.z0) * ft - (.56 if p['sex'] == 'm' else .52)]); size = .40; X_ = np.c_[R[:, 0] * ft, (R[:, 2] - f.z0) * ft] - c; N_ = np.cross(R[q['T'][:, 1]] - R[q['T'][:, 0]], R[q['T'][:, 2]] - R[q['T'][:, 0]]); t = q['T'][(np.abs(X_[q['T']]).min(1) < size * .5).all(1) & (N_[:, 1] < 0)]; used = np.unique(t); lut = np.full(len(R), -1); lut[used] = np.arange(len(used)); e = float(np.abs(X_[used]).max()) * 2 * 1.02
        L_ = badge(); n = 512; g = (np.arange(n) + .5) / n * e / size - (e / size - 1) / 2; yy, xx = np.meshgrid(g, g, indexing='ij'); ok = (yy > 0) & (yy < 1) & (xx > 0) & (xx < 1); al = np.where(ok, L_[(yy * 560).astype(int).clip(0, 559), (xx * 560).astype(int).clip(0, 559)], 0); pic = np.ones((n, n, 4), np.float32); pic[..., 3] = al
        parts.append(dict(k='badge', inf=dict(hair=True), T=lut[t], vi=q['vi'][used], uv=np.c_[X_[used, 0] / e + .5, X_[used, 1] / e + .5], rest=R[used], pic=pic, nor=None, lab=np.zeros(len(used), int), on=(parts.index(q), used)))
    # pack: every island gets a rectangle, faces and hands more finely than trousers
    blocks = []; faceZ = f.head('neck03').z
    for n, q in enumerate(parts):
        A3 = np.linalg.norm(np.cross(q['rest'][q['T'][:, 1]] - q['rest'][q['T'][:, 0]], q['rest'][q['T'][:, 2]] - q['rest'][q['T'][:, 0]]), axis=1); D2 = q['uv'][q['T']]; A2 = np.abs((D2[:, 1, 0] - D2[:, 0, 0]) * (D2[:, 2, 1] - D2[:, 0, 1]) - (D2[:, 1, 1] - D2[:, 0, 1]) * (D2[:, 2, 0] - D2[:, 0, 0])); tl = q['lab'][q['T'][:, 0]]
        for l in range(q['lab'].max() + 1):
            v = q['lab'] == l; t = tl == l; lo, hi = q['uv'][v].min(0), q['uv'][v].max(0); dens = math.sqrt(A3[t].sum() / max(1e-9, A2[t].sum())); z = q['rest'][v][:, 2].mean(); K = q['k']; w = 2.6 if K == 'skin' and z > faceZ else 1.7 if K == 'skin' else 4 if K == 'eyes' else 1.6 if K == 'teeth' else 2.2 if K in ('brows', 'badge') else 1.5 if K in ('hair', 'beard') else 1.2 if q['inf'].get('shoe') or q['inf'].get('glass') else 1 if K != 'lashes' else 1.5
            if K in ('hair', 'beard'): dens = min(dens, .9)
            H_, W_ = q['pic'].shape[:2]; blocks.append([n, l, lo, hi - lo, dens * w, (W_, H_)])
    def place(s):
        R = []; 
        for b in blocks: d = min(b[4] * s, max(b[5]) * 1.0); R.append((max(4, math.ceil(b[3][0] * d)) + 6, max(4, math.ceil(b[3][1] * d)) + 6))
        x = y = h = 0; at = {}
        for i in sorted(range(len(R)), key=lambda i: -R[i][1]):
            if R[i][0] > ATLAS: return None
            if x + R[i][0] > ATLAS: x, y, h = 0, y + h, 0
            at[i] = (x, y); x += R[i][0]; h = max(h, R[i][1])
            if y + h > ATLAS: return None
        return R, at
    lo, hi = 10, 40000
    for _ in range(24): m = (lo + hi) / 2; lo, hi = (m, hi) if place(m) else (lo, m)
    R, at = place(lo); A = np.zeros((ATLAS, ATLAS, 4), np.float32); A[..., :3] = .5; NM = np.ones((ATLAS // 2, ATLAS // 2, 4), np.float32) * [.5, .5, 1, 1]
    for i, (n, l, o0, sz, _, _) in enumerate(blocks):
        q = parts[n]; (w, h), (x, y) = R[i], at[i]; iw, ih = w - 6, h - 6; gx = o0[0] + (np.arange(w) - 3 + .5) / iw * sz[0]; gy = o0[1] + (np.arange(h) - 3 + .5) / ih * sz[1]; G = np.meshgrid(gx, gy); pic = shrink(q['pic'], max(q['pic'].shape[1] * sz[0] / iw, .01)); A[y:y + h, x:x + w] = sample(pic, *G)
        if q['nor'] is not None: x2, y2, w2, h2 = x // 2, y // 2, w // 2, h // 2; NM[y2:y2 + h2, x2:x2 + w2] = sample(shrink(q['nor'], q['nor'].shape[1] * sz[0] / iw * 2), G[0][::2, ::2][:h2, :w2], G[1][::2, ::2][:h2, :w2])
        v = q['lab'] == l; q.setdefault('out', np.zeros_like(q['uv']))[v] = (np.array([x + 3, y + 3]) + (q['uv'][v] - o0) / np.maximum(sz, 1e-9) * [iw, ih]) / ATLAS
    save(A, f"{OUT}/{p['id']}_look.png"); NM[..., 3] = 1; save(NM, f"{OUT}/{p['id']}_folds.png")
    # every pose: positions, normals and how much light reaches each point
    n0 = np.cumsum([0] + [len(q['vi']) for q in parts]); T = np.concatenate([q['T'] + b for q, b in zip(parts, n0)]); cut = sum(len(q['T']) for q in parts if not (q['inf'].get('hair') or q['inf'].get('glass'))); gloss = np.concatenate([np.full(len(q['vi']), {'skin': .55, 'eyes': .12, 'teeth': .22, 'hair': .68, 'beard': .8, 'brows': .8, 'lashes': .8, 'badge': .7}.get(q['k'], .45 if q['inf'].get('shoe') else .3 if q['inf'].get('glass') else .92), np.float32) for q in parts]); soft = sum(len(q['T']) for q in parts if q['k'] not in ('brows', 'lashes', 'badge')); out = dict(soft=soft, uv=np.concatenate([q['out'] for q in parts]).astype(np.float32), t=T.astype(np.uint32), cut=cut, gloss=gloss)
    for pose in POSES + tuple(p.get('poses', ())):
        mouth(res, pose in p.get('grin', {}).get('poses', ())); f.pose(pose); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); Ps, Ns = [], []; low = under(res, dg)
        for q in parts:
            if 'on' in q: b, u_ = q['on']; Ps.append(Ps[b][u_] + Ns[b][u_] * .005); Ns.append(Ns[b][u_]); continue
            o = res[q['k']][0]; e = o.evaluated_get(dg); me = e.to_mesh(); V = low.get(q['k']) if q['k'] in low else verts(o, me); N = np.empty(len(me.vertices) * 3, np.float32); me.vertex_normals.foreach_get('vector', N); N = N.reshape(-1, 3); e.to_mesh_clear(); V = np.c_[-V[:, 0], V[:, 2] - f.z0, V[:, 1]] * f.k; N = np.c_[-N[:, 0], N[:, 2], N[:, 1]]; Ps.append(V[q['vi']]); Ns.append(N[q['vi']])
        P_, N_ = np.concatenate(Ps).astype(np.float32), np.concatenate(Ns).astype(np.float32); out[pose + '_p'], out[pose + '_n'], out[pose + '_a'] = P_, N_, light(P_, N_, T[:cut] if True else T, pose)
    np.savez_compressed(f"{OUT}/{p['id']}.npz", **out); print(p['id'], 'done', len(T), 'triangles', sum(len(q['vi']) for q in parts), 'points', 'parts', [(q['k'], len(q['T'])) for q in parts])
def under(res, dg):
    """what lies under a garment stays under it, however the body bends"""
    order = res['skin'][1]['order']; M, F, N = {}, {}, {}
    for k in order: e = res[k][0].evaluated_get(dg); me = e.to_mesh(); M[k] = verts(res[k][0], me); F[k] = [f.vertices[:] for f in me.polygons]; n = np.empty(len(me.vertices) * 3, np.float32); me.vertex_normals.foreach_get('vector', n); N[k] = n.reshape(-1, 3); e.to_mesh_clear()
    def press(k, a, who, gap, sign, far):   # moves the points of k to the inner (-1) or outer (1) side of a; linings and hems, which face the other way, are left alone
        T = BVHTree.FromPolygons(M[a].tolist(), F[a]); V, Q = M[k], N[k]; n_ = 0
        for j in who:
            v = Vector(V[j].tolist()); co, n, _, d = T.find_nearest(v, far)
            if co is None or n.dot(Vector(Q[j].tolist())) < .35: continue
            if (v - co).dot(n) * sign < gap: V[j] = (co + n * gap * sign)[:]; n_ += 1
        return n_
    for i, k in reversed(list(enumerate(order))):   # the outermost first: each layer goes under those that are already in place
        me = res[k][0].data; c = np.empty(len(me.vertices), np.int32); me.attributes['cov'].data.foreach_get('value', c)
        for a in range(i + 1, len(order)):
            w = np.nonzero(c >> a & 1)[0]
            if len(w): press(k, order[a], w, (.005 if k == 'skin' else .009) + .003 * (a - i - 1), -1, .09)
    return M
def light(P_, N_, T, pose, rays=24):
    key = np.round(np.c_[P_, N_ * .2], 3); _, i, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); Q = P_.tolist(); b = len(Q); Q += [[-9, -.01, -9], [9, -.01, -9], [9, -.01, 9], [-9, -.01, 9]]; tree = BVHTree.FromPolygons(Q, T.tolist() + [[b, b + 1, b + 2], [b, b + 2, b + 3]], all_triangles=True); z = 1 - 2 * (np.arange(rays) + .5) / rays; a = np.arange(rays) * 2.39996; S = np.c_[np.cos(a) * np.sqrt(1 - z * z), z, np.sin(a) * np.sqrt(1 - z * z)]; r = np.empty(len(i), np.float32); D = 1.3
    E = P_[i] + N_[i] * .02; C = N_[i][:, None] * 1.001 + S[None]; C /= np.linalg.norm(C, axis=2, keepdims=True); cast = tree.ray_cast
    for j in range(len(i)):
        e = Vector(E[j].tolist()); s_ = 0.
        for d in C[j].tolist():
            h = cast(e, d, D)[3]
            if h is not None: s_ += 1 - h / D * .8
        r[j] = 1 - s_ / rays
    return np.clip(r, 0, 1)[inv.reshape(-1)]

if __name__ == '__main__':
    for i in ids:
        p = L.P[i]; KEEP = p.get('keep', .024); b, rig, parts = build(p); shut = None
        if p.get('grin'): shut = plain(parts); b, rig, parts = build(p, p['grin']['face'])
        res = settle(b, rig, parts, shut); export(p, res, Figure(rig, res, p['tall'], p))
