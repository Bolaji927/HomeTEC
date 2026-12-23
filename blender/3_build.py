"""Step 3: builds the whole building in Blender: solid parts by room and material, detailed furniture as linked copies, lamps, sky and sun. Saves hometec.blend and scene.pkl.
   blender -b --factory-startup -P 3_build.py"""
import bpy, sys, os, pickle, math, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np; from mathutils.bvhtree import BVHTree; from mathutils import Vector, Matrix
from scene import *; from tobpy import maker; import replace as RP, keep
t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.unit_settings.system = 'IMPERIAL'; sc.unit_settings.scale_length = .3048
A = pickle.load(open(WORK + '/assets.pkl', 'rb')) if os.path.exists(WORK + '/assets.pkl') else {}
S = Building(A).run(RP.replace, RP.erased); print('parts', len(S.parts), 'placed', len(S.placed), 'materials', len(S.M.list))
YUP = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))

S.charts(); solid = [P for P in S.parts if S.M.list[P['mat']]['cls'] not in ('glass', 'basic') and P['vis'] and P['ro'] == 0]
off = 0; V, T = [], []
for P in solid: V.append(P['p']); T.append(P['t'].astype(np.int64) + off); off += len(P['p'])
bvh = BVHTree.FromPolygons(np.concatenate(V).tolist(), np.concatenate(T).tolist(), all_triangles=True); n0 = len(S.ch)
S.cull(lambda q, d, l: bvh.ray_cast(Vector(q), Vector(d), l)[0] is not None); print('light-map pieces', n0, '->', len(S.ch), 'page', S.pack(), f'{time.time() - t0:.0f}s')
# extra props, set down on whatever is under them
def drop(x, y, z): h = bvh.ray_cast(Vector((x, y, z)), Vector((0, -1, 0)), 9)[0]; assert h is not None, (x, y, z); return h[1]
def wall(x, y, z, dx, dz): return bvh.ray_cast(Vector((x, y, z)), Vector((dx, 0, dz)), 12)[0]
S.placed += RP.extras(drop, wall); print('with props', len(S.placed))
# every placed model with its final colours, worked out once
resolved = {}
for q in S.placed:
    q['key'] = json.dumps([q['asset'], q['slots']], sort_keys=True, default=str)
    if q['key'] in resolved: continue
    resolved[q['key']] = o = []
    for part in A[q['asset']]:
        mi, tint, r, me = S.mat(q['slots'].get(part.get('slot')) or part['mat']); tint = np.asarray(tint, float)[None] * part['vt'][:, :3] if 'vt' in part else np.asarray(tint, float); o.append((mi, tint, part.get('vme', me), dict(part, r=r)))
CH = [(c['x'], c['y'], c['W'], c['H']) for c in S.ch]; todo = None
if keep.ONLY: keep.begin(WORK); todo = keep.match(WORK, S.parts, CH, S.LW, S.LH)
pickle.dump(dict(parts=S.parts, placed=S.placed, resolved=resolved, mats=S.M.list, LW=S.LW, LH=S.LH, charts=CH), open(WORK + '/scene.pkl', 'wb'))

bmat, mesh = maker(S.M, S.LW, S.LH)
cols = {}
APP = S.B.j['app']; ajar = lambda g: bool(g) and g.split(':')[0] in ('gen', 'rest', 'swing') and APP[g.split(':')[0]][int(g.split(':')[1])]['open']   # doors that stand open at the start
def coll(n, up=None):
    if n not in cols: cols[n] = bpy.data.collections.new(n); (up or sc.collection).children.link(cols[n])
    return cols[n]
tagname = lambda t: 'Fixed' if not t else 'Loose' if 'chairs' in t or 'teacher' in t else 'Tables' if 'tables' in t else 'Movable'
# solid parts, joined by material inside each group
def zone(P):
    x, y, z = P['p'].mean(0)
    if (P['grp'] or '').startswith('street') or x > 115.6 or z < -.3 or z > 67.4: return 'Outside'
    if P['grp'] == 'ceil': return 'Ceilings'
    if P['grp']: return 'Doors and lift'
    r = [(24.3, 1.4, 'Restrooms and north corridor') if 0 else None]
    if z < 9.4 and 1.2 < x < 29.6: return 'Restrooms 109-112'
    if x < 24.2 and z > 14.5: return 'Offices 115-121'
    if x < 1.2: return 'Kitchen 113'
    if 29.6 < x < 82.6 and z < 20.4: return 'Storage 107'
    if z > 45: return 'Classroom 105' if x < 51.2 else 'Classroom 104' if x < 71.8 else 'Workshop 103' if x < 96.8 else 'Classroom 102'
    return 'Public rooms 100-101'
B = {}
for pi, P in enumerate(S.parts):
    if not P['vis'] or P['sp'] == 'slab': continue
    if S.M.list[P['mat']]['cls'] == 'glow': c = P['p'].mean(0); P['tint'] = lamp(S.M.list[P['mat']], c[0], c[2])
    lm = int(P['uv2'][:, 0].max() >= 0) * (1 if todo is None or pi in todo else 2); B.setdefault((zone(P), tagname(P['tags']), P['mat'], lm, P['ro'] > 0, ajar(P['grp']), tuple(np.round(P['tint'], 4).tolist()) if S.M.list[P['mat']]['cls'] == 'glow' else None), []).append(P)
for (z, tg, m, lm, ro, aj, gl), P in B.items():
    ob = bpy.data.objects.new(f"{z} · {S.M.list[m].get('surf') or S.M.list[m]['cls']}", mesh('m', P, np.concatenate([q['uv2'] for q in P]))); ob.data.materials.append(bmat(m, gl)); coll(z).objects.link(ob); ob['tag'] = tg; ob['lm'] = int(lm); ob['street'] = int(z == 'Outside'); ob['ajar'] = int(aj)
    if S.M.list[m]['cls'] in ('glass', 'basic') or ro: ob.visible_shadow = ob.visible_diffuse = False
# detailed models: one mesh each, linked wherever they stand
AM = {}
for i, q in enumerate(S.placed):
    for k, (mi, tint, me, part) in enumerate(resolved[q['key']]):
        if (q['key'], k) not in AM: AM[q['key'], k] = d = mesh(q['asset'], [dict(part, tint=tint, me=me)]); d.materials.append(bmat(mi, tuple((np.array(S.M.list[mi]['em']) * S.M.list[mi]['ei']).tolist()) if S.M.list[mi]['cls'] == 'glow' else None))
        ob = bpy.data.objects.new(f"{q['asset']}.{i}", AM[q['key'], k]); ob.matrix_world = YUP @ Matrix(q['m'].tolist()) @ YUP.inverted(); coll('Furniture').objects.link(ob); ob['tag'] = tagname(q['tags']); ob['lm'] = 0
# unseen roof over the hung ceilings, so sun and sky only come in through real openings
for i, g in enumerate(S.B.j['roofs']):
    p, n, u, t = S.B.geo(g); ob = bpy.data.objects.new('Roof', mesh('roof', [dict(p=p, n=n, u=u, t=t, tint=np.zeros(3), r=1., me=0.)])); ob.data.materials.append(bmat(S.M.get(cls='flat', two=True))); coll('Roof').objects.link(ob); ob['tag'] = 'Fixed'; ob['lm'] = 0
# ---------- light: sky, two suns, and guides at every window and skylight ----------
w = bpy.data.worlds.new('Sky'); sc.world = w; w.use_nodes = True; N, L = w.node_tree.nodes, w.node_tree.links; bg = N['Background']; g = N.new('ShaderNodeNewGeometry'); x = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Incoming'], x.inputs[0]); k = N.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = -1; L.new(x.outputs[2], k.inputs[0])
mx = N.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'; mx.inputs[1].default_value = 0; L.new(k.outputs[0], mx.inputs[0]); sq = N.new('ShaderNodeMath'); sq.operation = 'SQRT'; L.new(mx.outputs[0], sq.inputs[0]); a = N.new('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = -.5; a.inputs[2].default_value = 1.5; L.new(sq.outputs[0], a.inputs[0]); bg.inputs[0].default_value = (.78, .89, 1, 1); L.new(a.outputs[0], bg.inputs[1])
for nm, d, c, pw in (('Sun day', (27, 142, 43), (1, .86, .68), 4.6), ('Sun golden hour', (100, 34, 30), (1, .56, .25), 4.4)):
    l = bpy.data.lights.new(nm, 'SUN'); l.color = c; l.energy = pw * math.pi; l.angle = .02; o = bpy.data.objects.new(nm, l); o.rotation_euler = Vector((d[0], -d[2], d[1])).to_track_quat('Z', 'Y').to_euler(); o.location = (60, -30, 40); coll('Light').objects.link(o)
def portal(c, nrm, w_, h_, up='Y'):
    l = bpy.data.lights.new('Opening', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = w_, h_; l.cycles.is_portal = True; o = bpy.data.objects.new('Opening', l); o.rotation_euler = Vector((nrm[0], -nrm[2], nrm[1])).to_track_quat('-Z', up).to_euler(); o.location = (c[0], -c[2], c[1]); coll('Light').objects.link(o)
for a_, b_, c_, d_ in ((25.08, 11.97, 28.69, 19.63), (57.15, 11.98, 60.81, 19.67), (89.09, 12.11, 92.71, 19.76)): portal(((a_ + c_) / 2, 12.7, (b_ + d_) / 2), (0, -1, 0), c_ - a_, d_ - b_)
import re as _re
pl = open(HERE + '/../src/js/plan.js').read(); plan = lambda k: json.JSONDecoder().raw_decode(pl[_re.search(rf'"{k}"\s*:\s*', pl).end():])[0]; wins = plan('windows')
for (x0, z0), (x1, z1) in plan('diag')['wins']: portal(((x0 + x1) / 2 + .1, 5, (z0 + z1) / 2 + .07), (.8196, 0, .5729), math.hypot(x1 - x0, z1 - z0), 6, 'Z')
for q in wins: z0, z1 = q['r'][1], q['r'][3]; portal((114.9, (q['sill'] + q['head']) / 2, (z0 + z1) / 2), (-1, 0, 0), z1 - z0, q['head'] - q['sill'], 'Z')
portal((115.3, .5, 15.5), (-1, 0, 0), 3.1, 6.8, 'Z')
sc['LW'], sc['LH'] = S.LW, S.LH
bpy.ops.wm.save_as_mainfile(filepath=WORK + '/hometec.blend', compress=True); print('objects', len(bpy.data.objects), 'saved', f'{time.time() - t0:.0f}s')
