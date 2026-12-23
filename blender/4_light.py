"""Step 4: Cycles works out the light on every wall, floor, ceiling and cabinet, in four separate layers (lamps, sky, midday sun, evening sun) and three furniture settings.
   blender -b work/hometec.blend -P 4_light.py -- [samples] [settings, e.g. 012] [layers, e.g. 0123]"""
import bpy, sys, os, time, pickle, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cyclesgpu as gpu, keep
WORK = os.path.dirname(bpy.data.filepath); a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; SPP = int(a[0]) if a else 192; VAR = a[1] if len(a) > 1 else '012'; LAY = a[2] if len(a) > 2 else '0123'
sc = bpy.context.scene; gpu.on(sc, SPP); W, H = sc['LW'], sc['LH']; t0 = time.time()
img = bpy.data.images.new('light', W, H, float_buffer=True, alpha=True); img.colorspace_settings.name = 'Non-Color'
# one object per furniture setting holds everything that has light-map space
groups = {}
for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.get('lm') == 1]: groups.setdefault(o['tag'], []).append(o)
for t, l in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in l: o.select_set(True)
    bpy.context.view_layer.objects.active = l[0]; bpy.ops.object.join(); l[0].name = 'LM ' + t; l[0]['tag'] = t; groups[t] = l[0]; l[0].data.uv_layers.active = l[0].data.uv_layers['light']
    for m in l[0].data.materials: n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n
print(f'joined {time.time() - t0:.0f}s')
suns = [bpy.data.objects['Sun day'], bpy.data.objects['Sun golden hour']]; bg = sc.world.node_tree.nodes['Background']; sky = bg.inputs[1].links[0].from_socket
lampmats = [m.node_tree.nodes['Principled BSDF'] for m in bpy.data.materials if m.node_tree and 'Principled BSDF' in m.node_tree.nodes and (m.name.startswith('glow') or m.name.startswith('image')) and m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value > 0]; power = [p.inputs['Emission Strength'].default_value for p in lampmats]
def layer(l):
    for p, k in zip(lampmats, power): p.inputs['Emission Strength'].default_value = k if l == 0 else 0
    for i, s in enumerate(suns): s.hide_render = l != 2 + i
    T = sc.world.node_tree.links
    for k in list(bg.inputs[1].links): T.remove(k)
    if l == 1: T.new(sky, bg.inputs[1])
    else: bg.inputs[1].default_value = 0
hidden = {'0': (), '1': ('Tables',), '2': ('Tables', 'Movable')}
for v in VAR:
    for o in bpy.data.objects:
        if o.type == 'MESH': o.hide_render = o.get('tag') in ('Loose', *hidden[v]) or o.get('ajar') == 1   # an open door can be closed later, so its shadow must not stay on the floor; nor that of chairs and people, who move the most and get soft shadows from the page instead
    for l in map(int, LAY):
        layer(l); img.generated_color = (0, 0, 0, 0); first = True
        for t, o in groups.items():
            if t in hidden[v]: continue
            bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
            bpy.ops.object.bake(type='DIFFUSE', pass_filter={'INDIRECT'} if l >= 2 else {'DIRECT', 'INDIRECT'}, margin=0, use_clear=first, target='IMAGE_TEXTURES'); first = False
        px = np.empty(W * H * 4, np.float32); img.pixels.foreach_get(px); q = px.reshape(H, W, 4)[::-1].astype(np.float16); np.save(f'{WORK}/lm_{v}{l}.npy', keep.paste(WORK, f'lm_{v}{l}.npy', q.copy()) if keep.ONLY else q); print(f'setting {v} layer {l} done {time.time() - t0:.0f}s  mean {px.reshape(-1, 4)[:, :3].mean():.4f}', flush=True)
if VAR[-1] == '2' and LAY[-1] == '3': import shutil; shutil.copy(WORK + '/scene.pkl', WORK + '/scene_lit.pkl')   # all light belongs to this scene now, see keep.py
