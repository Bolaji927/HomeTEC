"""Renders stills with Cycles. blender -b work/hometec.blend -P still.py -- outdir samples WxH light(day|golden|night) name:x,y,z,yaw,pitch,fov ..."""
import bpy, sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cyclesgpu as gpu; from mathutils import Matrix, Euler
a = sys.argv[sys.argv.index('--') + 1:]; out, spp, (w, h), li = a[0], int(a[1]), map(int, a[2].split('x')), a[3]; sc = bpy.context.scene; gpu.on(sc, spp, True)
sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.resolution_percentage = 100; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = {'day': .2, 'golden': .3, 'night': .5}[li]
bpy.data.objects['Sun day'].hide_render = li != 'day'; bpy.data.objects['Sun golden hour'].hide_render = li != 'golden'
bg = sc.world.node_tree.nodes['Background']
if li == 'night': [sc.world.node_tree.links.remove(l) for l in list(bg.inputs[1].links)]; bg.inputs[1].default_value = .01
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.sensor_fit = 'VERTICAL'; cam.data.clip_start = .05
for v in a[4:]:
    n, q = v.split(':'); x, y, z, yaw, pit, fov = map(float, q.split(',')); cam.location = (x, -z, y); cam.rotation_euler = Euler((math.pi / 2 + pit, 0, yaw)); cam.data.angle = math.radians(fov); sc.render.filepath = f'{out}/{n}.jpg'; sc.render.image_settings.file_format = 'JPEG'; bpy.ops.render.render(write_still=True)
