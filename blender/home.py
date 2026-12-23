"""The home screen pictures: path-traced photographs of the building, some at night with the lights on, some on a sunny day.
   blender -b work/hometec.blend -P home.py -- [width] [samples] [names, or all] [outdir]"""
import bpy, sys, os, math, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cyclesgpu as gpu; from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); WORK = HERE + '/work'; a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; W = int(a[0]) if a else 2560; SPP = int(a[1]) if len(a) > 1 else 1024; OUT = a[3] if len(a) > 3 else WORK + '/home'; os.makedirs(OUT, exist_ok=True)
# name: camera, what it looks at, width of view in degrees, sky, exposure, lens opening (0 = all sharp), distance in focus, and for some where the sun stands, how hazy the air in the big room is, how bright the lamps are and a door to swing
DIRECTOR = (9.05, 24.78, (6, 24.3, 9.1, 25.1), 0)   # the door of office 115: hinge, where it stands when open, and how far to leave it open in degrees
SHOTS = dict(
    street=((137.5, .9, -9.5), (112, 2.7, 24), 66, 'dusk', .5, 0, 30),
    alley=((139, 1.6, 47), (112, 2.6, 17), 62, 'night', .6, 0, 30),
    window=((127.5, 3.0, 40.2), (100, 3.5, 36.2), 58, 'dusk', .4, .02, 24),
    lounge=((124.6, 3.4, 9.6), (100, 3.5, 7.2), 56, 'dusk', .4, .02, 20),
    entry=((127.5, .6, 20.6), (110, 1.7, 11.6), 60, 'dusk', .5, .015, 14),
    doors=((52.6, 4.9, 41.7), (65.6, 4.4, 56.5), 54, 'dusk', .5, .012, 12),
    doors2=((60.2, 5.0, 45.6), (68.4, 4.1, 58), 74, 'dusk', .4, .01, 12),
    lesson=((57.6, 5.4, 41.2), (78, 2.9, 30), 66, 'day', .35, .012, 13),
    tables=((95.5, 6.3, 40.3), (50, 2.6, 27), 66, 'dusk', .8, .02, 26),
    workshop=((80.6, 5.0, 37.5), (83.5, 3.8, 58), 62, 'dusk', .45, .02, 14),
    kitchen=((-15.2, 4.4, 11.6), (-6.4, 4.2, 20.5), 58, 'dusk', .5, .012, 14),
    lobby=((94, 5.2, 31), (110, 3.4, 8), 66, 'golden', .55, .02, 22),
    sunny=((156, 2.4, 4), (113, 3.4, 26), 58, 'day', -.1, 0, 40),
    rays=((90.5, 4.8, 25.4), (116, 4.5, 37), 64, 'day', .6, 0, 30, dict(sun=(100, 42, 21), haze=.0085, lamps=.4)),
    director=((9.29, 5.0, 22.67), (2.7, 3.75, 19.7), 62, 'day', .3, .02, 7, dict(door=DIRECTOR)),
    cubicles=((11.95, 5.3, 45.2), (11.95, 4.0, 60), 74, 'day', .3, .01, 12),
    electrical=((34, 5.2, 63.4), (48, 3.9, 50), 66, 'day', .3, .012, 13),
    operations=((16.4, 5.2, 24.4), (21.4, 3.8, 16.5), 70, 'day', .3, .01, 7),
    inside=((98.8, 5.2, 46.4), (110, 4.2, 62), 72, 'day', .3, .01, 13))
# who is in the pictures: (who, pose, where): the middle of a chair to sit in, or x, z and which way to face in degrees (0 = north, 90 = west, 180 = south)
CLASS = [('rosa', 'sit', (63.75, 28.08)), ('ethan', 'sit_table', (63.75, 34.08)), ('mei', 'sit_table', (63.75, 37.92)), ('marcus', 'sit', (69.25, 25.92)), ('priya', 'sit_table', (69.25, 31.92)), ('walter', 'sit', (69.25, 37.92)), ('maya', 'sit_point', (69.25, 40.08)), ('omar', 'sit_table', (74.75, 28.08)),
    ('linda', 'sit', (74.75, 34.08)), ('diego', 'sit_table', (74.75, 40.08)), ('denise', 'sit', (80.25, 31.92)), ('kenji', 'sit_table', (80.25, 37.92)), ('sarah', 'sit', (85.75, 34.08)), ('teacher2', 'stand_point', (59.2, 31.5, -100))]
TALK = [('teacher4', 'stand', (108.5, 33.6, -150)), ('grace', 'stand', (110, 36.3, 29)), ('vikram', 'stand', (107.6, 36.9, -15))]; LOUNGE = [('denise', 'stand', (101.5, 12.2, -20)), ('vikram', 'stand', (101.8, 9.8, -160))]
CAST = dict(director=[('director', 'desk', (2.8, 18.275, 180))], lesson=CLASS, tables=CLASS, window=CLASS + TALK, alley=CLASS + TALK, street=[c for c in CLASS if c[0] != 'denise'] + LOUNGE, lounge=LOUNGE,
    lobby=[('teacher3', 'stand', (101.5, 19, 145)), ('grace', 'stand', (99.2, 19.6, -75)), ('vikram', 'stand', (103.4, 21.4, 38))],
    entry=[('teacher3', 'stand', (102.3, 10.6, -110))],
    rays=[('teacher4', 'stand', (104.8, 30.1, 166)), ('ethan', 'stand', (103.6, 32.6, -30)), ('maya', 'stand', (104.2, 35.3, -7))],
    electrical=[('teacher3', 'stand_point', (45.8, 53.4, -60)), ('diego', 'sit_table', (39.42, 50.88)), ('maya', 'sit', (41.58, 50.88)), ('kenji', 'sit_table', (43.38, 57.08)), ('sarah', 'sit', (37.62, 57.08))],
    doors=[('teacher2', 'stand', (63.2, 54.6, 50)), ('rosa', 'stand', (60.6, 53, -121)), ('omar', 'stand', (65.5, 51.8, 141))],
    workshop=[('teacher4', 'stand', (83.9, 50.6, 20)), ('marcus', 'stand', (86, 47.4, 150)), ('priya', 'stand', (82, 47, -160))],
    inside=[('teacher1', 'stand_point', (105.5, 57.5, -40)), ('linda', 'stand', (108.9, 55, 127)), ('ethan', 'stand', (102.4, 57.3, -94)), ('mei', 'stand', (108.4, 53, 147))],
    kitchen=[('grace', 'stand', (-8.6, 18.2, 100))])
CAST['doors2'] = CAST['doors']
SKY = dict(night=('qwantani_night_puresky', .25, 60), dusk=('qwantani_dusk_2_puresky', .32, 150), golden=('qwantani_sunset_puresky', 1, 0), day=('kloofendal_48d_partly_cloudy_puresky', 1, 0))
names = list(SHOTS) if len(a) < 3 or a[2] == 'all' else a[2].split(',')
sc = bpy.context.scene; gpu.on(sc, SPP, True); c = sc.cycles; c.max_bounces = 16; c.glossy_bounces = 8; c.transmission_bounces = 8; c.transparent_max_bounces = 32; c.sample_clamp_indirect = 20; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; c.denoising_prefilter = 'ACCURATE'; c.use_adaptive_sampling = SPP > 200; c.adaptive_threshold = .006
sc.render.resolution_x, sc.render.resolution_y = W, W * 9 // 16; sc.render.resolution_percentage = 100

# ---------- sharper scans where there are some ----------
for im in bpy.data.images:
    n = os.path.basename(im.filepath)
    if os.path.exists(f'{WORK}/hi/tex/{n}') and n.split('_')[0] in ('wood', 'pine', 'osb', 'weave', 'paint', 'concrete', 'asphalt', 'aggregate', 'slab', 'grass', 'brick', 'brickPaint', 'block', 'leather', 'plaster'): im.filepath = f'{WORK}/hi/tex/{n}'

# ---------- glass that reflects at an angle, as real panes do ----------
def principled(m): return next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m.node_tree else None
for m in bpy.data.materials:
    p = principled(m)
    if not p or not m.name.startswith('glass') or p.inputs['Alpha'].links or p.inputs['Alpha'].default_value > .35: continue
    N, L = m.node_tree.nodes, m.node_tree.links; tint = [min(1, .86 + .14 * v) for v in p.inputs['Base Color'].default_value[:3]]; t, g, x = N.new('ShaderNodeBsdfTransparent'), N.new('ShaderNodeBsdfGlossy'), N.new('ShaderNodeMixShader'); geo, dot = N.new('ShaderNodeNewGeometry'), N.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; L.new(geo.outputs['Incoming'], dot.inputs[0]); L.new(geo.outputs['Normal'], dot.inputs[1]); v = dot.outputs['Value']
    t.inputs[0].default_value = (*tint, 1); g.inputs['Roughness'].default_value = .004; 
    for op, k in (('ABSOLUTE', None), ('SUBTRACT', 1), ('POWER', 5), ('MULTIPLY_ADD', .93)):   # Schlick, the same from both sides of the pane
        q = N.new('ShaderNodeMath'); q.operation = op; L.new(v, q.inputs[1 if op == 'SUBTRACT' else 0]); v = q.outputs[0]
        if op == 'SUBTRACT': q.inputs[0].default_value = 1
        elif k: q.inputs[1].default_value = k
        if op == 'MULTIPLY_ADD': q.inputs[2].default_value = .045
    L.new(v, x.inputs[0]); L.new(t.outputs[0], x.inputs[1]); L.new(g.outputs[0], x.inputs[2]); L.new(x.outputs[0], next(n for n in N if n.type == 'OUTPUT_MATERIAL').inputs[0])

# ---------- the alley just after rain ----------
def wet(m, amount):
    N, L = m.node_tree.nodes, m.node_tree.links; p = principled(m); g = N.new('ShaderNodeNewGeometry')
    def noise(s, d): n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = s; n.inputs['Detail'].default_value = d; L.new(g.outputs['Position'], n.inputs['Vector']); return n.outputs[0]
    def ramp(v, lo, hi): r = N.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; r.inputs[1].default_value = lo; r.inputs[2].default_value = hi; L.new(v, r.inputs[0]); return r.outputs[0]
    pool = ramp(noise(.17, 5), .60 - amount * .12, .66 - amount * .12)
    def mix(kind, k, x, y):
        q = N.new('ShaderNodeMix'); q.data_type = kind; i = {'FLOAT': 0, 'RGBA': 6}[kind]; q.inputs[0].default_value = .5
        L.new(k, q.inputs[0]) if hasattr(k, 'links') else setattr(q.inputs[0], 'default_value', k)
        for s, v in ((i + 2 if kind == 'FLOAT' else 6, x), (i + 3 if kind == 'FLOAT' else 7, y)): L.new(v, q.inputs[s]) if hasattr(v, 'links') else setattr(q.inputs[s], 'default_value', v)
        return q.outputs[{'FLOAT': 0, 'RGBA': 2}[kind]]
    b = p.inputs['Base Color'].links[0].from_socket; h = N.new('ShaderNodeHueSaturation'); L.new(b, h.inputs['Color']); h.inputs['Value'].default_value = .5; h.inputs['Saturation'].default_value = 1.15; L.new(h.outputs[0], p.inputs['Base Color'])
    damp = N.new('ShaderNodeMath'); damp.operation = 'MULTIPLY'; damp.inputs[1].default_value = .42; r = p.inputs['Roughness']; L.new(r.links[0].from_socket, damp.inputs[0]) if r.links else setattr(damp.inputs[0], 'default_value', r.default_value); L.new(mix('FLOAT', pool, damp.outputs[0], .025), r)
    for n in N:
        if n.type == 'NORMAL_MAP': s = n.inputs[0].default_value; L.new(mix('FLOAT', pool, s, .02), n.inputs[0])
done, damp = {}, []
for o in bpy.data.objects:
    if o.type != 'MESH' or not o.get('street') or not o.data.materials: continue
    m = o.data.materials[0]; v = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', v); z = v.reshape(-1, 3)[:, 2]
    if m.name.split('-')[-1].split('.')[0] in ('aggregate', 'slab', 'asphalt') and np.median(z) < -2.4:
        if m.name not in done: done[m.name] = q = m.copy(); wet(q, 1 if 'aggregate' in m.name else .75)
        o.data = o.data.copy(); damp.append((o.data, m, done[m.name]))
print('wet', list(done))

# ---------- sky ----------
w = sc.world; N, L = w.node_tree.nodes, w.node_tree.links; bg = next(n for n in N if n.type == 'BACKGROUND'); env = N.new('ShaderNodeTexEnvironment'); mp = N.new('ShaderNodeMapping'); tc = N.new('ShaderNodeTexCoord'); L.new(tc.outputs['Generated'], mp.inputs[0]); L.new(mp.outputs[0], env.inputs[0])
for i in (0, 1):
    for k in list(bg.inputs[i].links): L.remove(k)
tn = N.new('ShaderNodeMix'); tn.data_type = 'RGBA'; tn.blend_type = 'MULTIPLY'; tn.inputs[0].default_value = 1; top = N.new('ShaderNodeMix'); top.data_type = 'RGBA'; top.blend_type = 'DARKEN'; top.inputs[0].default_value = 1; top.inputs[7].default_value = (6, 6, 6, 1); L.new(env.outputs[0], top.inputs[6]); L.new(top.outputs[2], tn.inputs[6]); L.new(tn.outputs[2], bg.inputs[0])
# the lamps on the front of the building, and the three over the sign
lamps = []
def spot(x, y, z, tx, ty, tz, watt, cone, col, r=.12):
    l = bpy.data.lights.new('Street lamp', 'SPOT'); l.energy = watt; l.color = col; l.spot_size = math.radians(cone); l.spot_blend = .7; l.shadow_soft_size = r; o = bpy.data.objects.new('Street lamp', l); o.location = (x, -z, y); o.rotation_euler = Vector((tx - x, -(tz - z), ty - y)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o); lamps.append(o)
for y, z in ((6.6, 45.3), (6.3, 15.49), (8.2, 76.8), (8.2, 88)): spot(117.45, y - .45, z, 116.6, y - 8, z, 2600, 125, (1, .72, .42))
for z in (21.6, 24.5, 27.4): spot(117.6, 9.0, z, 115.6, 6.2, z, 900, 95, (1, .86, .68), .06)
sun, noon = bpy.data.objects['Sun golden hour'], bpy.data.objects['Sun day']
# a little dust in the air of the big room, so that the sun draws beams through the windows
hz = bpy.data.materials.new('Haze'); hz.use_nodes = True; hn = hz.node_tree.nodes; hn.clear(); dust = hn.new('ShaderNodeVolumeScatter'); dust.inputs['Anisotropy'].default_value = .55; hz.node_tree.links.new(dust.outputs[0], hn.new('ShaderNodeOutputMaterial').inputs['Volume'])
bpy.ops.mesh.primitive_cube_add(size=1, location=(82.5, -32.7, 5.4)); air = bpy.context.object; air.scale = (62.4, 24, 10.6); air.data.materials.append(hz)
for o in bpy.data.objects:
    if o.type == 'LIGHT' and o.data.type == 'AREA' and o.data.cycles.is_portal: o.hide_render = False

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.clip_start = .05; cam.data.clip_end = 3000; cam.data.sensor_fit = 'HORIZONTAL'
sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '16'
def develop(path, out, ev):
    """soft glow round the lamps, then the same film-like colours as the walk-through"""
    im = bpy.data.images.load(path); w_, h_ = im.size; px = np.empty(w_ * h_ * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(h_, w_, 4); q = np.minimum(px[..., :3], 40); hot = np.maximum(q - 1.2, 0) ; s = w_ / 2560; add = 0
    def blur(d, r):
        k = np.fft.rfft2(d, s=(h_ + 4 * r, w_ + 4 * r), axes=(0, 1)); y = np.fft.fftfreq(h_ + 4 * r)[:, None]; x = np.fft.rfftfreq(w_ + 4 * r)[None]; return np.fft.irfft2(k * np.exp(-2 * (np.pi * r) ** 2 * (x * x + y * y))[..., None], s=(h_ + 4 * r, w_ + 4 * r), axes=(0, 1))[:h_, :w_]
    for r, k in ((5, .05), (22, .03), (90, .022)): add = add + blur(hot, max(1, int(r * s))) * k
    yy, xx = np.mgrid[0:h_, 0:w_]; v = 1 - .22 * np.clip(((xx / w_ - .5) ** 2 + (yy / h_ - .5) ** 2) * 2, 0, 1) ** 1.4; rng = np.random.default_rng(1); px[..., :3] = np.maximum((q + add) * v[..., None], 0) * (1 + rng.normal(0, .012, (h_, w_, 1))); im.pixels.foreach_set(px.ravel().astype(np.float32)); im.update()
    st = sc.render.image_settings; st.file_format = 'PNG'; st.color_depth = '8'; vs = sc.view_settings; vs.view_transform = 'AgX'; vs.look = 'AgX - Medium High Contrast'; vs.exposure = ev; im.save_render(out, scene=sc); st.file_format = 'OPEN_EXR'; st.color_depth = '16'; bpy.data.images.remove(im)
glow = [(q, q.default_value) for m in bpy.data.materials if m.name.startswith('glow') and principled(m) for q in [principled(m).inputs['Emission Strength']]]
def swing(hx, hz, box, deg):
    """turns a door that stands wide open toward shut; -> what puts it back"""
    back = []; a = math.radians(90 - deg)
    for o in bpy.data.objects:
        if o.type != 'MESH' or not o.get('ajar'): continue
        v = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', v); w = v.reshape(-1, 3).copy(); x, z = w[:, 0], -w[:, 1]; k = (x > box[0]) & (x < box[2]) & (z > box[1]) & (z < box[3]) & (w[:, 2] < 7.4)
        if not k.any(): continue
        dx, dz = x[k] - hx, z[k] - hz; w[k, 0] = hx + dx * math.cos(a) - dz * math.sin(a); w[k, 1] = -(hz + dx * math.sin(a) + dz * math.cos(a)); o.data.vertices.foreach_set('co', w.ravel()); o.data.update(); back.append((o.data, v))
    def undo():
        for d, v in back: d.vertices.foreach_set('co', v); d.update()
    return undo
try: import people_scene as folk; folk = folk if os.path.exists(folk.LOOK + '/director.npz') else None
except ImportError: folk = None
if not folk: print('no people in the pictures: run people.py first')
def arrive(l):
    r = []
    for who, pose, w in l if folk else []:
        if len(w) == 2: q = min((o for o in bpy.data.objects if o.name.startswith('nchair')), key=lambda o: math.hypot(o.matrix_world.translation.x - w[0], o.matrix_world.translation.y + w[1])); t, r_ = q.matrix_world.translation, q.matrix_world.to_euler().z; w = (t.x - .08 * math.sin(r_), -t.y - .08 * math.cos(r_), math.degrees(r_))
        r.append(folk.person(who, pose, w[0], w[1], math.radians(w[2]))[0])
    return r
for n in names:
    p, t, fov, sky, ev, ap, fd = SHOTS[n][:7]; more = SHOTS[n][7] if len(SHOTS[n]) > 7 else {}; day = sky == 'day'; f, k, rot = SKY[sky]; env.image = bpy.data.images.load(f'{HERE}/cache/sky/{f}.hdr', check_existing=True); bg.inputs[1].default_value = k; mp.inputs['Rotation'].default_value[2] = math.radians(rot); sun.hide_render = sky != 'golden'; noon.hide_render = not day; air.hide_render = not more.get('haze'); dust.inputs['Density'].default_value = more.get('haze', 0)
    q = more.get('sun', (100, 74, 62)); noon.rotation_euler = Vector((q[0], -q[2], q[1])).to_track_quat('Z', 'Y').to_euler(); noon.data.color = (1, .9, .76)
    for me, dry, w8 in damp: me.materials[0] = dry if day else w8
    for o in lamps: o.hide_render = day
    for i, v in glow: i.default_value = v * more.get('lamps', 1)
    shut = swing(*more['door']) if 'door' in more else None
    tn.inputs[7].default_value = dict(dusk=(.68, .84, 1.18, 1), night=(.42, .62, 1.3, 1)).get(sky, (1, 1, 1, 1))
    P, T = Vector((p[0], -p[2], p[1])), Vector((t[0], -t[2], t[1])); d = T - P; flat = Vector((d.x, d.y, 0)); cam.location = P; cam.rotation_euler = flat.to_track_quat('-Z', 'Y').to_euler(); cam.data.angle = math.radians(fov); cam.data.shift_y = d.z / flat.length / (2 * math.tan(math.radians(fov) / 2))   # level camera with a shifted lens: walls stay upright
    cam.data.dof.use_dof = ap > 0; cam.data.dof.focus_distance = fd; cam.data.dof.aperture_fstop = cam.data.lens / 1000 / max(ap * .3, 1e-4)
    here = arrive(CAST.get(n, []))
    sc.render.filepath = f'{OUT}/{n}.exr'; bpy.ops.render.render(write_still=True); develop(f'{OUT}/{n}.exr', f'{OUT}/{n}.png', ev); print('picture', n, flush=True)
    if shut: shut()
    for o in here: me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    # the page carries them as AVIF
    import subprocess, shutil
    if OUT == WORK + '/home' and shutil.which('ffmpeg'): os.makedirs(HERE + '/../src/data/home', exist_ok=True); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{OUT}/{n}.png', '-vf', 'scale=out_color_matrix=bt709:out_range=pc,format=yuv444p', '-color_range', 'pc', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1', '-c:v', 'libaom-av1', '-still-picture', '1', '-crf', '5', '-b:v', '0', '-cpu-used', '4', '-row-mt', '1', f'{HERE}/../src/data/home/{n}.avif'], check=True)
