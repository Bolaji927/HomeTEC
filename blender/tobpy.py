"""Turns the shared material descriptions and numpy shapes into Blender materials and meshes."""
import bpy, numpy as np; from scene import WORK, TI
FLIP = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)   # y-up feet -> Blender
def maker(M, LW=1, LH=1):
    # ---------- materials ----------
    bpms, IM = {}, {}
    def image(path, data=False):
        if path not in IM: IM[path] = bpy.data.images.load(path); IM[path].colorspace_settings.name = 'Non-Color' if data else 'sRGB'
        return IM[path]
    def bmat(i, glow=None):
        if (i, glow) in bpms: return bpms[i, glow]
        m = M.list[i]; b = bpy.data.materials.new(f"{m['cls']}-{m.get('surf') or i}"); b.use_nodes = True; N, L = b.node_tree.nodes, b.node_tree.links; p = N.get('Principled BSDF') or N.new('ShaderNodeBsdfPrincipled'); bpms[i, glow] = b; b['mid'] = i; mul = lambda *a: N.new('ShaderNodeMix')
        def mix(x, y):
            k = N.new('ShaderNodeMix'); k.data_type = 'RGBA'; k.blend_type = 'MULTIPLY'; k.inputs['Factor'].default_value = 1; k.clamp_result = False; L.new(x, k.inputs['A']); L.new(y, k.inputs['B']); return k.outputs['Result']
        def tex(path, sx, sy, data=False):
            uv = N.new('ShaderNodeUVMap'); uv.uv_map = 'uv'; mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (sx, sy, 1); t = N.new('ShaderNodeTexImage'); t.image = image(path, data); L.new(uv.outputs[0], mp.inputs[0]); L.new(mp.outputs[0], t.inputs[0]); return t
        c = m['cls']; at = N.new('ShaderNodeAttribute'); at.attribute_name = 'tint'; rm = N.new('ShaderNodeAttribute'); rm.attribute_name = 'rm'; sp = N.new('ShaderNodeSeparateColor'); L.new(rm.outputs['Color'], sp.inputs[0])
        if c in ('surf', 'atlas'):
            f = [1, 1] if c == 'atlas' else TI[m['surf']]['ft']; nm = 'atlas' if c == 'atlas' else m['surf']; a, n = tex(f"{WORK}/tex/{nm}_a.png", 1 / f[0], 1 / f[1]), tex(f"{WORK}/tex/{nm}_n.png", 1 / f[0], 1 / f[1], True); L.new(mix(a.outputs[0], at.outputs['Color']), p.inputs['Base Color'])
            q = N.new('ShaderNodeSeparateColor'); L.new(n.outputs[0], q.inputs[0]); k = N.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.use_clamp = True; L.new(q.outputs[2], k.inputs[0]); L.new(sp.outputs[0], k.inputs[1]); L.new(k.outputs[0], p.inputs['Roughness'])
            j = N.new('ShaderNodeCombineColor'); L.new(q.outputs[0], j.inputs[0]); L.new(q.outputs[1], j.inputs[1]); j.inputs[2].default_value = 1; nn = N.new('ShaderNodeNormalMap'); nn.uv_map = 'uv'; nn.inputs[0].default_value = m.get('ns', 1); L.new(j.outputs[0], nn.inputs[1]); L.new(nn.outputs[0], p.inputs['Normal'])
            if c == 'surf': L.new(sp.outputs[1], p.inputs['Metallic'])
            if m.get('cut'): L.new(a.outputs[1], p.inputs['Alpha'])
        elif c in ('image', 'basic', 'glass') and m.get('img') is not None:
            r = m.get('rep') or [1, 1]; a = tex(f"{WORK}/img{m['img']}.png", r[0], r[1]); col = a.outputs[0]
            if c == 'image': col = mix(col, at.outputs['Color'])
            else: v = N.new('ShaderNodeRGB'); v.outputs[0].default_value = (*m['color'], 1); col = mix(col, v.outputs[0])
            if c == 'basic' and not m['tr']: e = N.new('ShaderNodeEmission'); L.new(col, e.inputs[0]); L.new(e.outputs[0], N.get('Material Output').inputs[0])
            else:
                L.new(col, p.inputs['Base Color'])
                if c != 'image': L.new(a.outputs[1], p.inputs['Alpha']); p.inputs['Roughness'].default_value = m['rough']
                elif m['emap']: L.new(a.outputs[0], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = m['ei'] * max(m['em'])
            if c == 'image': L.new(sp.outputs[0], p.inputs['Roughness']); L.new(sp.outputs[1], p.inputs['Metallic'])
            if m.get('nimg') is not None: n = tex(f"{WORK}/img{m['nimg']}.png", r[0], r[1], True); nn = N.new('ShaderNodeNormalMap'); nn.uv_map = 'uv'; L.new(n.outputs[0], nn.inputs[1]); L.new(nn.outputs[0], p.inputs['Normal'])
        elif c == 'image':
            n = tex(f"{WORK}/img{m['nimg']}.png", *m['rep'], True); nn = N.new('ShaderNodeNormalMap'); nn.uv_map = 'uv'; L.new(n.outputs[0], nn.inputs[1]); L.new(nn.outputs[0], p.inputs['Normal']); L.new(at.outputs['Color'], p.inputs['Base Color']); L.new(sp.outputs[0], p.inputs['Roughness'])
        elif c in ('glass', 'basic'):
            p.inputs['Base Color'].default_value = (*m['color'], 1); p.inputs['Roughness'].default_value = m['rough']; p.inputs['Alpha'].default_value = m['op']
        elif c == 'glow':
            p.inputs['Base Color'].default_value = (*m['color'], 1); g = max(max(glow or (0,)), 1e-6); p.inputs['Emission Color'].default_value = (*[v / g for v in glow or (0, 0, 0)], 1); p.inputs['Emission Strength'].default_value = g; b.cycles.emission_sampling = 'FRONT' if g > 3 else 'NONE'   # constant, so Cycles knows how much each lamp matters
        else:
            L.new(at.outputs['Color'], p.inputs['Base Color']); L.new(sp.outputs[0], p.inputs['Roughness']); L.new(sp.outputs[1], p.inputs['Metallic'])
            if c == 'coat': p.inputs['Coat Weight'].default_value = .8
        return b
    def mesh(name, P, uv2=None):
        """P: list of parts sharing one material"""
        p = np.concatenate([q['p'] for q in P]) @ FLIP.T; n = np.concatenate([q['n'] for q in P]) @ FLIP.T; u = np.concatenate([q['u'] for q in P]); o = np.cumsum([0] + [len(q['p']) for q in P[:-1]]); t = np.concatenate([q['t'].astype(np.int64) + k for q, k in zip(P, o)])
        me = bpy.data.meshes.new(name); me.vertices.add(len(p)); me.vertices.foreach_set('co', p.astype(np.float32).ravel()); me.loops.add(t.size); me.loops.foreach_set('vertex_index', t.ravel().astype(np.int32)); me.polygons.add(len(t)); me.polygons.foreach_set('loop_start', np.arange(0, t.size, 3, dtype=np.int32)); me.update()
        f = t.ravel(); l = me.uv_layers.new(name='uv'); l.data.foreach_set('uv', u[f].astype(np.float32).ravel())
        if uv2 is not None: l = me.uv_layers.new(name='light'); l.data.foreach_set('uv', (uv2[f] / [LW, LH] * [1, -1] + [0, 1]).astype(np.float32).ravel())
        vc = lambda k, w: np.concatenate([np.broadcast_to(c if c.ndim != 1 or len(c) != len(q['p']) or len(c) == w else c[:, None], (len(q['p']), w)) for q in P for c in [np.asarray(q.get(k, 1), float)]])
        a = me.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[vc('tint', 3), np.ones(len(p))].astype(np.float32).ravel()); a = me.color_attributes.new('rm', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[vc('r', 1), vc('me', 1), np.zeros((len(p), 2))].astype(np.float32).ravel())
        me.normals_split_custom_set_from_vertices(n.astype(np.float32).tolist()); me.validate(); return me
    return bmat, mesh
