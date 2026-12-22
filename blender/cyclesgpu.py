import bpy
def on(sc, spp=64, denoise=False):
    p = bpy.context.preferences.addons['cycles'].preferences; sc.render.engine = 'CYCLES'
    for t in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI', 'METAL'):
        try: p.compute_device_type = t
        except TypeError: continue
        p.get_devices(); g = [d for d in p.devices if d.type == t and 'Processor' not in d.name]
        if g:
            for d in p.devices: d.use = d in g
            sc.cycles.device = 'GPU'; print('rendering on', g[0].name); break
    sc.cycles.samples = spp; sc.cycles.use_adaptive_sampling = False; sc.cycles.use_denoising = denoise; sc.cycles.max_bounces = 10; sc.cycles.diffuse_bounces = 8; sc.cycles.glossy_bounces = 4; sc.cycles.transparent_max_bounces = 16; sc.cycles.sample_clamp_indirect = 12; sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False; sc.cycles.use_light_tree = True
