"""Makes the teacher once and keeps the result in teacher/ (so this only has to run again to change who it is). Needs the MPFB add-on for Blender (extensions.blender.org, installed as an extension)
   and MakeHuman's system assets unpacked in a folder (makehumancommunity.org, public domain, CC0):
   MH=/path/to/assets blender -b -P teacher.py"""
import bpy, os, math, numpy as np; from mathutils import Matrix, Vector
X = os.environ['MH']; OUT = os.path.dirname(os.path.abspath(__file__)) + '/teacher'; TALL = 5 + 8 / 12; os.makedirs(OUT, exist_ok=True)   # 5 ft 8 in.
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
from bl_ext.user_default.mpfb.services.humanservice import HumanService as HS; from bl_ext.user_default.mpfb.services.targetservice import TargetService
m = TargetService.get_default_macro_info_dict(); m.update(gender=1., age=.56, muscle=.52, weight=.5, height=.5, proportions=.6); m['race'] = dict(asian=0, caucasian=.25, african=.75)
b = HS.create_human(macro_detail_dict=m); HS.set_character_skin(X + '/skins/middleage_african_male/middleage_african_male.mhmat', b, skin_type='MAKESKIN'); rig = HS.add_builtin_rig(b, 'default')
PARTS = dict(suit=('Clothes', 'clothes/male_casualsuit01/male_casualsuit01'), shoes=('Clothes', 'clothes/shoes01/shoes01'), hair=('Hair', 'hair/short02/short02'), brows=('Eyebrows', 'eyebrows/eyebrow001/eyebrow001'), eyes=('Eyes', 'eyes/high-poly/high-poly'))
obs = {'skin': b}
for k, (t, p) in PARTS.items(): obs[k] = HS.add_mhclo_asset(f'{X}/{p}.mhclo', b, asset_type=t, subdiv_levels=0, material_type='MAKESKIN')
# ---------- standing at ease, arms by the sides ----------
P = rig.pose.bones; upd = bpy.context.view_layer.update; upd()
def turn(B, M): h = Matrix.Translation(B.head); B.matrix = h @ M @ h.inverted() @ B.matrix; upd()
def aim(a, c, d, twist=0): B = P[a]; d = Vector(d).normalized(); turn(B, Matrix.Rotation(twist, 4, d) @ (P[c].head - B.head).normalized().rotation_difference(d).to_matrix().to_4x4())
for s, k in (('L', 1), ('R', -1)):
    aim('upperleg01.' + s, 'lowerleg01.' + s, (k * -.004, -.02, -1)); aim('lowerleg01.' + s, 'foot.' + s, (k * -.02, .04, -1)); f = P['foot.' + s]; aim('foot.' + s, 'toe1-1.' + s, (k * .24, -1, (P['toe1-1.' + s].head - f.head).z / .17))
    aim('clavicle.' + s, 'shoulder01.' + s, (k, .10, -.02)); aim('upperarm01.' + s, 'lowerarm01.' + s, (k * .135, .05, -1)); aim('lowerarm01.' + s, 'wrist.' + s, (k * .03, -.16, -1), k * -.35)
    D = lambda i: P[f'finger{i}-2.{s}'].head - P[f'finger{i}-1.{s}'].head; mid = D(3).normalized()   # fingers together, thumb close to the hand
    for i, q in ((1, .5), (2, .8), (4, .8), (5, .85)): d = D(i).normalized(); turn(P[f'finger{i}-1.{s}'], Matrix.Rotation(d.angle(mid) * q, 4, d.cross(mid).normalized()))
    for i in (2, 3, 4, 5):
        for j in (1, 2, 3): ax = (P[f'finger2-1.{s}'].head - P[f'finger5-1.{s}'].head).normalized(); turn(P[f'finger{i}-{j}.{s}'], Matrix.Rotation(k * (.10 + .05 * i) * (.6 if j == 3 else 1), 4, ax))
# ---------- out: shapes in feet, y up, and the pictures they use ----------
raw = {}; want = dict(skin=6000, suit=7000, shoes=1200, hair=3400, brows=200, eyes=600); dg = bpy.context.evaluated_depsgraph_get()
for k, o in obs.items():
    n = sum(len(p.vertices) - 2 for p in o.evaluated_get(dg).data.polygons)
    if n > want[k] * 1.05: d = o.modifiers.new('less', 'DECIMATE'); d.ratio = want[k] / n
dg = bpy.context.evaluated_depsgraph_get(); dg.update()
for k, o in obs.items():
    e = o.evaluated_get(dg); me = e.to_mesh(); me.shade_smooth(); me.calc_loop_triangles(); T = np.array([t.loops[:] for t in me.loop_triangles]); L = len(me.loops); vi = np.empty(L, np.int32); me.loops.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); n = np.empty(L * 3, np.float32); me.corner_normals.foreach_get('vector', n); u = np.empty(L * 2); me.uv_layers.active.data.foreach_get('uv', u)
    M = np.array(o.matrix_world); p = co.reshape(-1, 3)[vi] @ M[:3, :3].T + M[:3, 3]; q = n.reshape(-1, 3) @ np.linalg.inv(M[:3, :3]); q /= np.linalg.norm(q, axis=1, keepdims=True); yup = lambda a: np.c_[a[:, 0], a[:, 2], -a[:, 1]]; p, q, u = yup(p), yup(q), u.reshape(-1, 2)
    T = T[~(u[T] @ [1, -1] > .78).all(1)] if k == 'eyes' else T   # without the clear dome in front of the eye
    if k == 'shoes': T = T[~(u[T] > [.82, .72]).all(2).all(1)]   # nor the socks, which stick out through the trousers
    _, i, inv = np.unique(np.c_[p.round(5), q.round(2), u.round(5)], axis=0, return_index=True, return_inverse=True); raw[k] = [p[i], q[i], u[i], inv.reshape(-1)[T].reshape(-1, 3)]; print(k, len(T))
A = np.concatenate([r[0] for r in raw.values()]); lo, hi = A.min(0), A.max(0); c = np.concatenate([raw['suit'][0]]); c = (c.min(0) + c.max(0)) / 2; s = TALL / (hi[1] - lo[1]); turnback = np.array([-1, 1, -1])   # looks toward -z, like everything else that has a front
np.savez_compressed(OUT + '/teacher.npz', **{f'{k}_{n}': (((r[0] - [c[0], lo[1], c[2]]) * s * turnback) if n == 'p' else r[1] * turnback if n == 'n' else r[2] if n == 'u' else r[3]).astype(np.uint32 if n == 't' else np.float32) for k, r in raw.items() for i, n in enumerate('pnut')})
def pic(src, out, px, alpha=False, what='RGB'):
    im = bpy.data.images.load(src); im.scale(px, px); a = np.empty(px * px * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(px, px, 4)
    if alpha: a[..., :3] = a[..., 3:]
    a[..., 3] = 1; o = bpy.data.images.new('o', px, px); o.colorspace_settings.name = im.colorspace_settings.name; o.pixels.foreach_set(a.ravel()); o.filepath_raw = f'{OUT}/{out}.png'; o.file_format = 'PNG'; o.save()
D = lambda k: f'{X}/{PARTS[k][1]}'
pic(X + '/skins/middleage_african_male/middleage_darkskinned_male_diffuse.png', 'skin_diff', 1024); pic(D('suit') + '_diffuse.png', 'suit_diff', 1024); pic(D('suit') + '_normal.png', 'suit_nor', 1024); pic(D('shoes') + '_diffuse.png', 'shoes_diff', 256)
pic(D('hair') + '_diffuse.png', 'hair_diff', 512); pic(D('hair') + '_diffuse.png', 'hair_alpha', 512, True)
bs = [f for f in os.listdir(os.path.dirname(D('brows'))) if f.endswith('.png')]; print(bs); pic(os.path.dirname(D('brows')) + '/' + bs[0], 'brows_diff', 256); pic(os.path.dirname(D('brows')) + '/' + bs[0], 'brows_alpha', 256, True); es = [f for f in os.listdir(X + '/eyes/materials') if f.endswith('.png')]; print(es); pic(X + '/eyes/materials/' + ('brown_eye.png' if 'brown_eye.png' in es else es[0]), 'eyes_diff', 256)
