"""Puts the people made by people.py into a Blender scene: for the home screen pictures (home.py) and for the small portraits in the People menu.
   blender -b --factory-startup -P people_scene.py        renders the portraits (cache/people/look/faces)"""
import bpy, os, sys, math, numpy as np; HERE = os.path.dirname(os.path.abspath(__file__)); LOOK = os.environ.get('OUT', HERE + '/cache/people/look')
made = {}
def mats(who):   # two materials: solid parts, and hair, glasses, brows and badges cut out by the picture's transparency
    if who in made: return made[who]
    r = []
    for cut in (0, 1):
        m = bpy.data.materials.new('person ' + who); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
        def tex(kind, space): t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{LOOK}/{who}_{kind}.png', check_existing=True); t.image.alpha_mode = 'CHANNEL_PACKED'; t.image.colorspace_settings.name = space; return t
        t, f, nm, at = tex('look', 'sRGB'), tex('folds', 'Non-Color'), N.new('ShaderNodeNormalMap'), N.new('ShaderNodeAttribute'); at.attribute_name = 'gloss'; nm.inputs[0].default_value = .8
        L.new(t.outputs[0], b.inputs['Base Color']); L.new(f.outputs[0], nm.inputs[1]); L.new(nm.outputs[0], b.inputs['Normal']); L.new(at.outputs['Fac'], b.inputs['Roughness'])
        if cut: L.new(t.outputs[1], b.inputs['Alpha'])
        r.append(m)
    made[who] = r; return r
def person(who, pose, x, z, yaw, y=0):
    """x, y, z and yaw as on the page: feet, y up, yaw 0 looks towards -z. A sitting figure shares its origin with the chair"""
    q = np.load(f'{LOOK}/{who}.npz'); turn = lambda a: np.c_[a[:, 0], -a[:, 2], a[:, 1]]; P, N, T = turn(q[pose + '_p']), turn(q[pose + '_n']), q['t'].reshape(-1, 3).astype(int)
    me = bpy.data.meshes.new(who); me.from_pydata(P.tolist(), [], T.tolist()); me.uv_layers.new(name='u').data.foreach_set('uv', q['uv'][T.ravel()].ravel()); [me.materials.append(m) for m in mats(who)]
    me.polygons.foreach_set('material_index', (np.arange(len(T)) >= q['cut']).astype(int)); me.shade_smooth(); me.normals_split_custom_set(N[T.ravel()].tolist()); me.attributes.new('gloss', 'FLOAT', 'POINT').data.foreach_set('value', q['gloss'])
    o = bpy.data.objects.new('person ' + who, me); o.location = (x, -z, y); o.rotation_euler[2] = yaw; bpy.context.scene.collection.objects.link(o); return o, float(P[:, 2].max())
def portraits(ids):
    import cyclesgpu as gpu; from mathutils import Vector
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    sc = bpy.context.scene; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (.92, .96, 1, 1); b.inputs[1].default_value = .55
    s = bpy.data.lights.new('sun', 'SUN'); s.energy = 2.6; s.angle = .3; o = bpy.data.objects.new('sun', s); o.rotation_euler = (.75, .5, .2); sc.collection.objects.link(o); cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    gpu.on(sc, 160); sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = 192; os.makedirs(LOOK + '/faces', exist_ok=True)
    for i in ids:
        o, top = person(i, 'stand', 0, 0, 0); p, t = Vector((2.4, 9, top - .15)), Vector((0, 0, top - .62)); cam.location = p; cam.rotation_euler = (t - p).to_track_quat('-Z', 'Y').to_euler(); cam.data.angle = math.radians(10.5); sc.render.filepath = f'{LOOK}/faces/{i}.png'; bpy.ops.render.render(write_still=True); bpy.data.objects.remove(o)
if __name__ == '__main__': sys.path.insert(0, HERE); import people_list as L; a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; portraits(a[0].split(',') if a else list(L.P))
