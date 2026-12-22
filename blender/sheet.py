"""Picture of every model in assets.pkl.  blender -b --factory-startup -P sheet.py -- out.jpg columns [names]"""
import bpy, sys, os, pickle, math, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from scene import *; from tobpy import maker; import cyclesgpu as gpu; from mathutils import Euler
a = sys.argv[sys.argv.index('--') + 1:]; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; A = pickle.load(open(WORK + '/assets.pkl', 'rb')); names = a[2:] or list(A); cols = int(a[1])
class S: M = Mats(); B = None
mat = lambda d: Building.mat(S, d); bmat, mesh = maker(S.M); rows = math.ceil(len(names) / cols)
for i, n in enumerate(names):
    P = np.concatenate([q['p'] for q in A[n]]); lo, hi = P.min(0), P.max(0); k = 1.45 / np.linalg.norm(hi - lo); c = (lo + hi) / 2; x, y = i % cols * 1.5, -(i // cols) * 1.5; ry = .55
    for q in A[n]:
        mi, t, r, me = mat(q['mat']); R = np.array([[math.cos(ry + math.pi), 0, math.sin(ry + math.pi)], [0, 1, 0], [-math.sin(ry + math.pi), 0, math.cos(ry + math.pi)]]) if n in ('task', 'meet', 'cafe', 'guest') else np.array([[math.cos(ry), 0, math.sin(ry)], [0, 1, 0], [-math.sin(ry), 0, math.cos(ry)]]); X = np.array([[1, 0, 0], [0, math.cos(.42), -math.sin(.42)], [0, math.sin(.42), math.cos(.42)]]) @ R
        p = ((q['p'] - c) * k) @ X.T + [x, y, 0]; tint = np.asarray(t, float) * q['vt'] if 'vt' in q else t; o = bpy.data.objects.new(n, mesh(n, [dict(p=p, n=q['n'] @ X.T, u=q['u'], t=q['t'], tint=tint, r=r, me=q.get('vme', me))])); o.data.materials.append(bmat(mi)); sc.collection.objects.link(o)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .66, .7, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .75
for d, e, s in ((Euler((.9, .35, .5)), 2.6, .3), (Euler((1.1, -.6, -1.2)), .7, .6)): l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.angle = s; o = bpy.data.objects.new('s', l); o.rotation_euler = d; sc.collection.objects.link(o)
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = max(cols, rows) * 1.5; o = bpy.data.objects.new('c', cam); o.location = ((cols - 1) * .75, -10, (1 - rows) * .75); o.rotation_euler = (math.pi / 2, 0, 0); sc.collection.objects.link(o); sc.camera = o; px = 330 if len(names) > 12 else 520
gpu.on(sc, 64, True); sc.render.resolution_x, sc.render.resolution_y = cols * px, rows * px; sc.render.filepath = a[0]; sc.render.image_settings.file_format = 'JPEG'; sc.view_settings.view_transform = 'AgX'; bpy.ops.render.render(write_still=True)
