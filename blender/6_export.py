"""Step 6: packs the finished building for the web page: shapes joined by material and area, detailed models stored once with their positions, surfaces as WebP and light as AVIF. Writes src/data/hometec.bin.
   python 6_export.py"""
import sys, os, json, pickle, gzip, struct, subprocess, zlib, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from concurrent.futures import ThreadPoolExecutor
from bp import Blueprint, WORK, HERE, mat4; from scene import TI
S = pickle.load(open(WORK + '/scene.pkl', 'rb')); J = Blueprint().j; M = S['mats']; blob = bytearray(); LM = json.load(open(WORK + '/lm.json'))

# ---------- numbers are stored as differences between neighbours, split into byte planes, which zip very well ----------
def pack(a):
    a = np.asarray(a, np.int64); a = a.reshape(len(a), -1); d = np.diff(a, axis=0, prepend=0); z = np.where(d >= 0, d * 2, -d * 2 - 1).astype(np.uint64); o = [len(blob), a.shape[1], []]
    for k in range(a.shape[1]):
        n = max(1, (int(z[:, k].max(initial=0)).bit_length() + 7) // 8); o[2].append(n); by = z[:, k].astype('<u8').view(np.uint8).reshape(-1, 8)
        for b in range(n): blob.extend(by[:, b].tobytes())
    return o
def geo(p, n, u, t, tint, rm, uv2=None, ao=None, ps=2048, us=4096):
    nv = len(p); full = lambda a, w: np.broadcast_to(np.asarray(a, float), (nv, w)); q = dict(nv=nv, ni=t.size, ps=ps, us=us, p=pack(np.round(p * ps)), n=pack(np.round(np.clip(n, -1, 1) * 127)), i=pack(t.reshape(-1).astype(np.int64)))
    q['u'] = pack(np.round(u * us)); q['c'] = pack(np.round(np.clip(full(tint, 3) / 4, 0, 1) * 65535)); q['r'] = pack(np.round(np.clip(full(rm, 2) * [.5, 1], 0, 1) * 255))
    if uv2 is not None: q['l'] = pack(np.where(uv2[:, :1] < 0, 65535, np.round(uv2 * 8)))
    if ao is not None: q['a'] = pack(np.round(np.clip(ao, 0, 1) * 255))
    return q
uvscale = lambda m: 1 / np.array(TI[m['surf']]['ft']) if m['cls'] == 'surf' else np.array(m.get('rep') or [1, 1], float)

# ---------- solid parts ----------
app = J['app']; piv = {f'{k}:{i}': mat4(d['pivot']) for k in ('gen', 'rest', 'swing') for i, d in enumerate(app[k])}; B, slab = {}, {}
for P in S['parts']:
    m = M[P['mat']]; g = P['grp'] or ''; p, n, u = P['p'].astype(float), P['n'].astype(float), P['u'] * uvscale(m)
    if P['sp'] and P['sp'].startswith('slab:'):
        q = (p - piv[g][:3, 3]) @ piv[g][:3, :3]; slab[g] = [q.min(0).round(4).tolist(), q.max(0).round(4).tolist()]
        if not P['vis']: continue
    if not P['vis']: continue
    if g in piv: A = piv[g]; p = (p - A[:3, 3]) @ A[:3, :3]; n = n @ A[:3, :3]
    if g == 'skirt': src = mat4(P['src']['m']); p = (p - src[:3, 3]) @ np.linalg.inv(src[:3, :3]).T; skirt = src[:3, 3].tolist()
    if m["cls"] == "surf" or m.get("wrap"): u = u - np.floor(u.min(0))
    clear = m['cls'] in ('glass', 'basic') and m.get('tr'); c = p.min(0) / 2 + p.max(0) / 2; ch = 12 if clear and P['ro'] == 0 else 40
    cast = int(not clear and m['cls'] not in ('glow', 'basic') and P['ro'] == 0 and not (P['sp'] or '').startswith(('ground', 'floor'))); far = P['sp'] == 'ground'
    key = (g, '+'.join(P['tags'] or []), P['mat'], cast, P['ro'], bool(P.get('mir')), P['uv2'][:, 0].max() >= 0, 'far' if far else (int(c[0] // ch), int(c[2] // ch), bool(c[1] > 7.5 and g != 'ceil')) if not g or g in ('ceil', 'street') else 0)
    if P.get('mir'): key += (len(B),)
    B.setdefault(key, []).append((p, n, u, P['t'].astype(np.int64), P['tint'], (P['r'], P['me']), P['uv2'], P))
batches = []
for k, L in B.items():
    L.sort(key=lambda q: q[7].get('piece') or '')   # what belongs to one movable piece stays together, so the page can lift it out
    o = np.cumsum([0] + [len(q[0]) for q in L[:-1]]); cat = lambda i: np.concatenate([q[i] for q in L]); wide = lambda i, w: np.concatenate([np.broadcast_to(np.asarray(q[i], float), (len(q[0]), w)) for q in L])
    p = cat(0); org = [0, 0, 0]
    if k[5]: X = mat4(L[0][7]['src']['m']); p = (p - X[:3, 3]) @ X[:3, :3]; X = X.T.ravel().round(6).tolist()
    q = geo(p, cat(1), cat(2), np.concatenate([a[3] + b for a, b in zip(L, o)]), wide(4, 3), wide(5, 2), cat(6) if k[6] else None, ps=256 if k[7] == 'far' else 2048); q.update(g=k[0], tags=k[1], m=k[2], cast=k[3], ro=k[4]); batches.append(q)
    if k[5]: q['mir'] = X
    v = i = 0; own = {}
    for a in L: nm = a[7].get('piece'); s = own.setdefault(nm, [nm, v, 0, i, 0]); s[2] += len(a[0]); s[4] += a[3].size; v += len(a[0]); i += a[3].size
    own.pop(None, None)
    if own: q['own'] = list(own.values())
# ---------- detailed models ----------
keys = {}; models = []
for key, parts in S['resolved'].items():
    keys[key] = len(models); out = []
    for mi, tint, me, a in parts:
        gid = id(a['p']); big = np.abs(a['p']).max(); out.append(geo(a['p'], a['n'], a['u'] * uvscale(M[mi]), a['t'], tint, np.column_stack([np.broadcast_to(np.asarray(v, float).reshape(-1), len(a['p'])) for v in (a.get('r', 1), me)]), ao=a.get('ao'), ps=int(min(16384, 32768 / max(big, .5))), us=16384 if M[mi]['cls'] == 'atlas' else 4096) | dict(m=mi, cast=int(M[mi]['cls'] not in ('glow', 'glass', 'basic') and not a.get('nocast'))))
        if 'far' in a: f = a['far']; out[-1]['far'] = geo(f['p'], f['n'], f['u'] * uvscale(M[mi]), f['t'], np.asarray(tint, float).reshape(-1, 3)[0], (float(np.ravel(a.get('r', 1))[0]), float(np.ravel(me)[0])), ao=f['ao'], ps=out[-1]['ps'])
    models.append(out)
placed = [[keys[q['key']], '+'.join(q['tags'] or []), q['m'][:3].T.ravel().round(5).tolist(), q.get('piece') or ''] for q in S['placed']]
lid = []
for g in J['roofs']: p, n, u, t = Blueprint.geo(BP := globals().setdefault('_bp', Blueprint()), g); lid.append(geo(p, n, u, t, 1, (1, 0)))

# ---------- pictures ----------
files = {}; used = sorted({b['m'] for b in batches} | {a['m'] for m in models for a in m}); surfs = sorted({M[i]['surf'] for i in used if M[i]['cls'] == 'surf'}); imgs = sorted({M[i][k] for i in used for k in ('img', 'nimg') if M[i].get(k) is not None}); small = {'acoustic', 'mesh', 'fur', 'plastic', 'peg', 'paint', 'brushed', 'quartz', 'soil', 'bark', 'plaster', 'cork', 'card'}
jobs = []
def webp(src, name, q, size=None): jobs.append((src, name, q, size)); files[name] = None
for s in surfs:
    z = 512 if s in small else None
    webp(f'{WORK}/tex/{s}_a.png', f's/{s}_a', 88, z); webp(f'{WORK}/tex/{s}_n.png', f's/{s}_n', 90, z)
for i in imgs: webp(f'{WORK}/img{i}.png', f'i/{i}', 88)
if any(M[i]['cls'] == 'atlas' for i in used): webp(WORK + '/tex/atlas_a.png', 'atlas_a', 88); webp(WORK + '/tex/atlas_n.png', 'atlas_n', 88)
os.makedirs(WORK + '/webp', exist_ok=True)
def run(j):
    src, name, q, z = j; out = f"{WORK}/webp/{name.replace('/', '-')}.webp"
    if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(src): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, *(['-vf', f'scale={z}:{z}:flags=area'] if z else []), '-c:v', 'libwebp', '-quality', str(q), '-compression_level', '6', out], check=True)
    files[name] = open(out, 'rb').read()
with ThreadPoolExecutor(8) as ex: list(ex.map(run, jobs))
for v in '012':
    for l in range(4):
        for n in (f'lm_{v}{l}', f'vol_{v}{l}', f'dir_{v}{l}'):
            if os.path.exists(f'{WORK}/{n}.avif'): files[n] = open(f'{WORK}/{n}.avif', 'rb').read()
    if os.path.exists(f'{WORK}/vol_{v}_ok.webp'): files[f'vol_{v}_ok'] = open(f'{WORK}/vol_{v}_ok.webp', 'rb').read()
app.pop('out', None); app.pop('foliage', None); names = [k[2:k.index('"', 2)] for k in keys]; head = dict(names=names, mats=[M[i] if i in set(used) else None for i in range(len(M))], batches=batches, models=models, placed=placed, lid=lid, slab=slab, skirt=skirt, app=app, lm=LM)
h = json.dumps(head, separators=(',', ':')).encode(); files['world'] = gzip.compress(struct.pack('<I', len(h)) + h + b' ' * (-len(h) % 4) + bytes(blob), 9); files['coll'] = gzip.compress(open(WORK + '/coll.bin', 'rb').read(), 9)
idx, off = {}, 0
for n, b in files.items(): idx[n] = [off, len(b)]; off += len(b)
i = json.dumps(idx, separators=(',', ':')).encode()
with open(HERE + '/../src/data/hometec.bin', 'wb') as f: f.write(struct.pack('<I', len(i)) + i); [f.write(b) for b in files.values()]
tot = lambda p: sum(len(b) for n, b in files.items() if n.startswith(p)) / 1e6
print(f"{len(batches)} pieces, {sum(b['ni'] for b in batches) // 3} + {sum(sum(a['ni'] for a in models[q[0]]) for q in placed) // 3} triangles, {len(models)} models placed {len(placed)} times; MB: shapes {tot('world'):.1f} surfaces {tot('s/'):.1f} atlas {tot('atlas'):.1f} pictures {tot('i/'):.1f} light {tot('lm_') + tot('vol') + tot('dir'):.1f}  total {off / 1e6:.1f}")
