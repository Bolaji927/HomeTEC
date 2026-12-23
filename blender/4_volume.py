"""Step 4b: light for everything that can move (furniture, doors, the lift): a 3D grid of light through the whole building, traced by volume.cpp from the same scene.
   python 4_volume.py [samples] [settings]"""
import sys, os, json, pickle, re, subprocess, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import OpenImageIO as oi; from bp import WORK, HERE; from scene import TI, lamp
S = pickle.load(open(WORK + '/scene.pkl', 'rb')); M = S['mats']; SPP = sys.argv[1] if len(sys.argv) > 1 else '256'; VAR = sys.argv[2] if len(sys.argv) > 2 else '012'
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); _m = {}
def mean(path):
    if path not in _m: b = oi.ImageBuf(path); a = b.get_pixels(oi.FLOAT)[::4, ::4]; a = np.repeat(a[..., :1], 3, 2) if a.shape[2] < 3 else a; w = a[..., 3:4] if a.shape[2] == 4 else np.ones(a.shape[:2] + (1,)); _m[path] = (lin(a[..., :3]) * w).reshape(-1, 3).sum(0) / max(w.sum(), 1e-6)
    return _m[path]
table, rows = {}, []
def matid(m, tint, me, c):
    al = np.asarray(tint, float); al = al.reshape(-1, al.shape[-1])[:, :3].mean(0); em = np.zeros(3)
    if m['cls'] == 'surf': al = al * TI[m['surf']]['mean']
    elif m['cls'] == 'atlas': al = al * mean(f'{WORK}/tex/atlas_a.png')
    elif m['cls'] == 'image':
        if m.get('img') is not None: t = mean(f"{WORK}/img{m['img']}.png"); al = al * t; em = np.array(m['em']) * m['ei'] * t if m['emap'] else em
        if em.max() < .09: em = np.zeros(3)
    elif m['cls'] == 'glow': al = np.array(m['color']); em = lamp(m, c[0], c[2])
    k = tuple(np.r_[np.minimum(.86, al) * (1 - .35 * float(np.mean(me))), em].round(3).tolist())
    if k not in table: table[k] = len(rows); rows.append(k)
    return table[k]
V, I = [], []; tag = lambda t: 0 if not t else 2 if 'tables' in t else 1
def add(p, t, m, tint, me, tg):
    mt = M[m]
    if mt['cls'] in ('glass', 'basic') or mt.get('cut'): return
    q = p[t]; V.append(q.reshape(-1, 9).astype(np.float32)); I.append(np.full(len(t), matid(mt, tint, me, p.mean(0)) | (0x800000 if mt.get('two') else 0) | tg << 24, np.int32))
APP = json.load(open(WORK + '/blueprint.json'))['app']; ajar = lambda g: bool(g) and g.split(':')[0] in ('gen', 'rest', 'swing') and APP[g.split(':')[0]][int(g.split(':')[1])]['open']
for P in S['parts']:
    if P['vis'] and not ajar(P['grp']) and P['ro'] == 0 and P['sp'] != 'slab' and P['grp'] != 'gate': add(P['p'], P['t'], P['mat'], P['tint'], P['me'], tag(P['tags']))
for q in S['placed']:
    if {'chairs', 'teacher'} & set(q['tags'] or []): continue   # see 4_light.py
    for mi, tint, me, part in S['resolved'][q['key']]: p = part['p'] @ q['m'][:3, :3].T + q['m'][:3, 3]; t = part.get('lo', part['t']); add(p, t[:, ::-1] if np.linalg.det(q['m'][:3, :3]) < 0 else t, mi, tint, me, tag(q['tags']))
por = []
for a, b, c, d in ((25.08, 11.97, 28.69, 19.63), (57.15, 11.98, 60.81, 19.67), (89.09, 12.11, 92.71, 19.76)): por += [a, 12.7, b, 0, 0, d - b, c - a, 0, 0]
pl = open(HERE + '/../src/js/plan.js').read(); plan = lambda k: json.JSONDecoder().raw_decode(pl[re.search(rf'"{k}"\s*:\s*', pl).end():])[0]
for w in plan('windows'): _, z0, _, z1 = w['r']; por += [114.9, w['sill'], z0, 0, w['head'] - w['sill'], 0, 0, 0, z1 - z0]
por += [115.3, -2.9, 13.95, 0, 6.8, 0, 0, 0, 3.1]; sun = []
for d, c, pw in (((27, 142, 43), (1, .86, .68), 4.6), ((100, 34, 30), (1, .56, .25), 4.4)): d = np.array(d, float); sun += [*(d / np.linalg.norm(d)), *(np.array(c) * pw * np.pi)]
n = sum(len(i) for i in I); f = open(WORK + '/scene.bin', 'wb'); np.array([len(rows), n, len(por) // 9, 0], np.int32).tofile(f); [np.array(a, np.float32).tofile(f) for a in (sun, np.array(rows).ravel(), por)]; np.concatenate(V).tofile(f); np.concatenate(I).tofile(f); f.close(); print(n, 'triangles', len(rows), 'materials')
subprocess.run(['g++', '-O3', '-march=native', '-ffast-math', '-std=c++20', '-pthread', HERE + '/volume.cpp', '-o', WORK + '/volume'], check=True)
# how much of each light-map texel is hidden inside something else, used by step 5
L = [np.c_[P['p'][t].reshape(-1, 9), P['uv2'][t].reshape(-1, 6)].astype(np.float32) for P in S['parts'] for t in [P['t'][(P['uv2'][P['t']][:, :, 0] >= 0).all(1)]] if len(t)]; np.concatenate(L).tofile(WORK + '/lmtris.bin')
for v in VAR: subprocess.run([WORK + '/volume', WORK + '/scene.bin', WORK, v, '0', WORK + '/lmtris.bin', str(S['LW']), str(S['LH'])], check=True)
for v in VAR if SPP != '0' else '': subprocess.run([WORK + '/volume', WORK + '/scene.bin', WORK, v, SPP], check=True)
