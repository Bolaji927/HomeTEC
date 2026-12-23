"""Turns the blueprint plus the detailed Blender models into one description of the building: final materials, solid parts, placed models and light-map space.
Used by 3_build.py (Blender scene), 4_light.py and 5_export.py. Everything here is plain numpy, in feet, y up."""
import json, os, re, numpy as np
from bp import Blueprint, mat4, WORK, HERE
TI = json.load(open(WORK + '/tex/info.json')); lin = lambda c: np.where(np.asarray(c, float) <= .04045, np.asarray(c, float) / 12.92, ((np.asarray(c, float) + .055) / 1.055) ** 2.4)
hexc = lambda h: lin([(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255])
# how bright the blueprint's own drawn texture was on average: keeps every stain and paint at the shade it had
AVG = dict(wood=.74, pine=.8, ply=.72, butcher=.66, weave=.6, paint=1, plastic=1, concrete=.52, asphalt=.4, aggregate=.24, slab=.46, brickPaint=.5, block=.5, marmo=.6, quartz=.86, fur=.62, carpet=.44, brushed=.9, card=1.05, mesh=.7, subway=.86, acoustic=.96, peg=.8, cork=.36, plank=.6, terrazzo=.62, hex=.74, grass=.42, brick=.3, osb=.4)
TRUE = {'osb', 'cork', 'brick', 'terrazzo'}   # shown in their own scanned or designed colour

# colour and strength of the light in each part of the building: soft white in public rooms and offices, crisp white in the shops and storage
ZONE = lambda x, z: (1.36, 1.3, 1.22) if z < 9.4 and x < 29.6 else (1, .95, .89) if x < 24.2 else (1, .98, .96) if z > 45 and x > 71.9 else (1, .95, .89) if z > 45 else ((5.4, 5.5, 5.6) if x < 40.2 and z < 10.2 else (3.3, 3.35, 3.4)) if z < 20.4 and 29.6 < x < 82.6 else (2.45, 2.22, 1.93)

def lamp(m, x, z):
    """how strongly a glowing material lights the room"""
    if abs(m['ei'] - 2.6) < .01: return np.array(ZONE(x, z)) * 15          # ceiling panels and strips
    return np.array(m['em']) * m['ei'] * {1.5: 3, 1.7: 22, .65: 4}.get(round(m['ei'], 2), 1)   # stair strips, the pendants over the lounge tables, its side lamp

class Mats:
    """final materials: parts that share a surface share a material; tint, roughness and metalness travel with the vertices"""
    def __init__(s): s.list, s.key = [], {}
    def get(s, **k):
        q = json.dumps(k, sort_keys=True)
        if q not in s.key: s.key[q] = len(s.list); s.list.append(k)
        return s.key[q]
def tinted(surf, color, k=None, true=False):
    """vertex tint that makes a surface's average come out as the wanted colour"""
    m = np.array(TI[surf]['mean']); c = np.asarray(color, float)
    return c if true or surf in TRUE else c * (AVG.get(surf, .8) if k is None else k) / m

class Building:
    def __init__(s, assets=None):
        s.B = Blueprint(); s.M = Mats(); s.assets = assets; s.bm = [s.convert(m) for m in s.B.mats]
    # blueprint material -> (final material id, tint, roughness factor, metalness)
    def convert(s, m):
        c = np.array(m['color'], float); r, me = m['rough'], m['metal']; two = m['side'] == 2; base = dict(two=two); basic = m['type'] == 'MeshBasicMaterial'; em = np.array(m['em']) * m['ei']
        if m['type'] == 'ShaderMaterial': return None
        if m['tr'] or basic:
            return s.M.get(cls='basic' if basic else 'glass', img=m.get('map'), nimg=m.get('nmap'), rep=m.get('rep'), color=c.round(4).tolist(), op=m['op'], at=m['at'], dw=m['dw'], tr=m['tr'], rough=r, metal=me, em=np.array(m['em']).round(4).tolist(), ei=m['ei'], emap=m['emap'], two=two, id=m['id'] if basic else None), np.ones(3), 1, 0
        if m.get('map') is not None or m.get('nmap') is not None:
            return s.M.get(cls='image', img=m.get('map'), nimg=m.get('nmap'), rep=m.get('rep'), wrap=m.get('wrap', False), ns=m['ns'], em=np.array(m['em']).round(4).tolist(), ei=round(m['ei'], 4), emap=m['emap'], **base), c, r, me
        if em.max() > .01: return s.M.get(cls='glow', color=c.round(4).tolist(), em=np.array(m['em']).round(4).tolist(), ei=round(m['ei'], 4), **base), np.ones(3), r, me
        f = 'card' if m['name'] == 'card' else m.get('surf')
        if f: k = TI[f]; return s.M.get(cls='surf', surf=f, ns=round(min(1.6, max(.35, m['ns'])), 1), **base), tinted(f, c), r / max(k['rough'], .3), me
        if m['cc'] > .5: return s.M.get(cls='coat', **base), c, r, me
        return s.M.get(cls='flat', **base), c, r, me
    def mat(s, d):
        """material written in the model library: {'c': hex or [r,g,b], 'surf': name, 'r': roughness, 'm': metal, ...}, or a palette name from the blueprint"""
        if isinstance(d, str): return s.bm[next(i for i, m in enumerate(s.B.mats) if m['name'] == d)]
        if 'bp' in d: return s.bm[d['bp']]
        c = hexc(d['c']) if isinstance(d.get('c'), int) else np.array(d.get('c', [1, 1, 1]), float); r, me = d.get('r', .6), d.get('m', 0); two = bool(d.get('two'))
        if d.get('atlas'): return s.M.get(cls='atlas', two=two, cut=bool(d.get('cut'))), c, 1, 0
        if d.get('em'): return s.M.get(cls='glow', color=c.round(4).tolist(), em=(hexc(d['em']) if isinstance(d['em'], int) else np.array(d['em'])).round(4).tolist(), ei=d.get('ei', 1), two=two), np.ones(3), r, me
        if d.get('surf'): return s.M.get(cls='surf', surf=d['surf'], ns=d.get('ns', 1), two=two), tinted(d['surf'], c, d.get('k')), r / max(TI[d['surf']]['rough'], .3), me
        return s.M.get(cls='coat' if d.get('coat') else 'flat', two=two), c, r, me

    def run(s, replace, erased=None):
        """walks the blueprint. replace(node, building) may return placed models [(asset name, 4x4, {slot: material})]; its own parts are then skipped"""
        B = s.B; gone, s.placed = set(), []
        for n in B.nodes:
            if n['up'] >= 0 and n['up'] in gone: gone.add(n['id']); continue
            r = replace(n, s) if replace else None
            if r is not None: gone.add(n['id']); s.placed += [dict(asset=a, m=np.asarray(m, float), slots=sl or {}, tags=n['tags'], piece=n.get('piece'), grp=n['grp']) for a, m, sl in r]
        kids = {}; s.kidmats = kids
        s.parts = []; s.special = {}
        for i, m in enumerate(B.meshes):
            if m['a'] in gone: continue
            if erased and not m['grp']:
                q = B.world(m)[0]
                if erased(q.min(0), q.max(0)): continue
            q = s.bm[m['mat']]
            if q is None or m['sp'] == 'contact': continue
            if not m['vis'] and not (m['sp'] or '').startswith('slab'): continue
            p, n, u, t = B.world(m)
            if B.mats[m['mat']].get('surf') in ('brickPaint', 'brick', 'block'):   # walls built at an angle had their courses standing on end
                e, d = p[t][:, 1:] - p[t][:, :1], u[t][:, 1:] - u[t][:, :1]; w = np.abs(e[..., 1])
                if (np.abs(d[..., 0]) * w).sum() > 1.6 * (np.abs(d[..., 1]) * w).sum(): u = u[:, ::-1]
            s.parts.append(dict(p=p, n=n, u=u, t=t, mat=q[0], tint=q[1], r=q[2], me=q[3], tags=m['tags'], piece=m.get('piece'), grp=m['grp'], sp=m['sp'], ro=m['ro'], mir=m.get('mir'), vis=m['vis'], src=m, emissive=B.mats[m['mat']]))
        return s
    def node_mats(s, nid, surf=None):
        """materials used by the blueprint parts of a marker (to keep each chair's fabric, each tote's colour)"""
        o = []
        for m in s.B.meshes:
            if m['a'] == nid and m['mat'] not in o and (surf is None or s.B.mats[m['mat']].get('surf') == surf): o.append(m['mat'])
        return o

    # ---------- light-map space ----------
    PAGE_W = 4096
    def charts(s):
        out = []; foot = s.B.j['app']
        inside = lambda c: (-11.45 < c[0] < 115.2) and (.12 < c[2] < 66.95) and (-3.05 < c[1] < 12.75) and not (c[0] < -.6 and c[2] > 30.9) and not (c[0] < -.6 and c[2] < 1) and not (c[0] < -9.55 and c[2] < 19)
        dead = lambda c: c[1] > 9.1 and not (29.6 < c[0] < 82.6 and c[2] < 20.6) and not (24.8 < c[0] < 29 and 11.7 < c[2] < 19.9) and not (88.8 < c[0] < 93 and 11.8 < c[2] < 20)
        for pi, P in enumerate(s.parts):
            P['uv2'] = np.full((len(P['p']), 2), -1, np.float32); mt = s.M.list[P['mat']]
            if P['grp'] not in (None, 'ceil') or mt['cls'] in ('glass', 'basic', 'glow') or P['ro'] > 0 or (P['sp'] or '') in ('ground', 'street') or P['mir']: continue
            p, t = P['p'], P['t']; e = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); ar = np.linalg.norm(e, axis=1) / 2; A = ar.sum()
            if A < 1.0: continue
            M = mat4(P['src']['m']); L = M[:3, :3]; sc = np.linalg.norm(L, axis=0); Q = L / sc; loc = (p - M[:3, 3]) @ Q; en = (e / np.maximum(ar[:, None] * 2, 1e-12)) @ Q; ax = np.abs(en).argmax(1); sg = np.sign(en[np.arange(len(en)), ax]); uv = None
            # vertices are shared between charts only when the shape was welded; split them so each chart owns its corners
            keyv = {}; newp, newt = [], np.zeros_like(t); made = []
            for a in range(3):
                for sn in (1, -1):
                    f = np.where((ax == a) & (sg == sn) & (ar > 1e-7))[0]
                    if not len(f): continue
                    b, c = (a + 1) % 3, (a + 2) % 3; d = loc[t[f]].mean(1)[:, a]; order = np.argsort(d); lv = np.zeros(len(f), int); dd = d[order]; cut = np.r_[0, np.cumsum(np.diff(dd) > .12)]; lv[order] = cut
                    if len(set(lv)) > 24: continue
                    for k in np.unique(lv):
                        g = f[lv == k]; T = t[g]; q2 = loc[T][:, :, [b, c]]; lo = q2.reshape(-1, 2).min(0); hi = q2.reshape(-1, 2).max(0); w, h = hi - lo; pa = np.abs((q2[:, 1, 0] - q2[:, 0, 0]) * (q2[:, 2, 1] - q2[:, 0, 1]) - (q2[:, 1, 1] - q2[:, 0, 1]) * (q2[:, 2, 0] - q2[:, 0, 0])).sum() / 2
                        if ar[g].sum() < .12 or w < .03 or h < .03 or pa > w * h * 1.03: continue
                        wn = Q[:, a] * sn; ctr = p[T].reshape(-1, 3).mean(0); probe = ctr + wn * .3; low = np.array([probe[0], min(probe[1], p[T][..., 1].min() + .4), probe[2]])   # a wall that starts below the ceiling counts, even if most of it is above
                        if not inside(probe) or dead(low): continue
                        if wn[1] < -.9 and ctr[1] < .3 and ctr[1] > -.5: continue      # undersides on the floor
                        if wn[1] > .9 and ctr[1] < -.01 and not (ctr[0] > 102 and ctr[2] < 19.6): continue   # base slab under the finish floors
                        if wn[1] > .9 and 8.9 < ctr[1] < 9.6 and P['grp'] != 'ceil': continue   # tops of walls, above the ceiling
                        den = 14 if wn[1] > .9 and ctr[1] < .2 else 7 if ctr[1] > 8.6 or ctr[1] > 8.6 else 12
                        if P['grp'] == 'ceil': den = 6
                        made.append(dict(part=pi, tris=g, lo=lo, ax=(b, c), den=den, w=w, h=h))
            if not made: continue
            P['loc'] = loc; out += made
        s.ch = out; return out
    def cull(s, ray):
        """drops charts nobody can see: every ray from them is blocked within a foot and a half (backs of cabinets, buried faces)"""
        keep = []
        for c in s.ch:
            P = s.parts[c['part']]; T = P['p'][P['t'][c['tris']]]; rng = np.random.default_rng(np.abs(np.round(T.mean((0, 1)) * 100)).astype(int).tolist()); n = np.cross(T[0, 1] - T[0, 0], T[0, 2] - T[0, 0]); big = np.argsort(-np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1))[:4]; n = n / max(np.linalg.norm(n), 1e-9); ok = False
            for k in range(28):
                f = T[big[k % len(big)]]; a, b = rng.random(2)
                if a + b > 1: a, b = 1 - a, 1 - b
                q = f[0] + (f[1] - f[0]) * a + (f[2] - f[0]) * b + n * .015; d = rng.normal(size=3); d /= np.linalg.norm(d); d = d + n * 1.02; d /= np.linalg.norm(d)
                if not ray(q, d, 1.5): ok = True; break
            if ok: keep.append(c)
        s.ch = keep; have = {c['part'] for c in keep}
        for i, P in enumerate(s.parts):
            if i not in have: P.pop('loc', None)
    def pack(s):
        W = s.PAGE_W; PAD = 2
        for c in s.ch: c['pw'] = int(np.ceil(c['w'] * c['den'])) + 1 + PAD * 2; c['ph'] = int(np.ceil(c['h'] * c['den'])) + 1 + PAD * 2; c['rot'] = c['ph'] > c['pw']
        for c in s.ch: c['W'], c['H'] = (c['ph'], c['pw']) if c['rot'] else (c['pw'], c['ph'])
        order = sorted(s.ch, key=lambda c: (-c['H'], -c['W'])); sky = [[0, 0, W]]   # skyline
        for c in order:
            best = None
            for i in range(len(sky)):
                x = sky[i][0]
                if x + c['W'] > W: break
                y = 0; j = i; left = c['W']
                while left > 0: y = max(y, sky[j][1]); left -= sky[j][2] if j > i else sky[j][2]; j += 1
                if best is None or y + c['H'] < best[0] or (y + c['H'] == best[0] and x < best[1]): best = (y + c['H'], x, y, i)
            top, x, y, i = best; c['x'], c['y'] = x, y; new = [x, top, c['W']]; sky.insert(i, new); j = i + 1
            while j < len(sky) and sky[j][0] < x + c['W']:
                sh = x + c['W'] - sky[j][0]
                if sh >= sky[j][2]: sky.pop(j)
                else: sky[j][0] += sh; sky[j][2] -= sh; break
            j = 0
            while j + 1 < len(sky):
                if sky[j][1] == sky[j + 1][1]: sky[j][2] += sky[j + 1][2]; sky.pop(j + 1)
                else: j += 1
        H = max(c['y'] + c['H'] for c in s.ch); s.LW, s.LH = W, int(np.ceil(H / 64) * 64)
        # write the second set of texture coordinates (in texels), giving every chart its own corners
        by = {}
        for c in s.ch: by.setdefault(c['part'], []).append(c)
        for pi, cs in by.items():
            P = s.parts[pi]; loc = P.pop('loc'); t = P['t'].copy(); add = {k: [] for k in ('p', 'n', 'u', 'uv2')}; base = len(P['p'])
            for c in cs:
                T = P['t'][c['tris']]; vs, inv = np.unique(T, return_inverse=True); q = (loc[vs][:, list(c['ax'])] - c['lo']) * c['den'] + PAD + .5
                if c['rot']: q = q[:, ::-1]
                add['p'].append(P['p'][vs]); add['n'].append(P['n'][vs]); add['u'].append(P['u'][vs]); add['uv2'].append(q + [c['x'], c['y']]); t[c['tris']] = inv.reshape(T.shape) + base; base += len(vs)
            for k in add: P[k] = np.concatenate([P[k]] + add[k]).astype(np.float32)
            used, inv = np.unique(t, return_inverse=True); P['t'] = inv.reshape(t.shape).astype(np.uint32)
            for k in add: P[k] = P[k][used]
        return s.LW, s.LH
