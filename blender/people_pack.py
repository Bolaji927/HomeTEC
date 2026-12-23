"""Packs the people made by people.py for the page: shapes, six or seven poses each, pictures and portraits. Writes src/data/people.bin, which build.mjs puts into index.html.
   python people_pack.py      (after people.py and people_scene.py; needs numpy and avifenc)
   A pose is stored as what is left after moving 64 stiff pieces of the standing figure into place; directions of the surface are worked out again by the page (src/js/people.js does the same sums)."""
import os, sys, json, gzip, struct, subprocess, numpy as np; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); import people_list as L
if 'director' not in L.P: sys.exit(f'{L.PRIVATE} is missing, and the page needs the person it describes: src/data/people.bin is left as it was')
LOOK = os.environ.get('OUT', HERE + '/cache/people/look'); WEB = LOOK + '/web'; os.makedirs(WEB, exist_ok=True); POSES = ('stand', 'stand_point', 'stand_table', 'sit', 'sit_point', 'sit_table'); K, PS, US = 64, 2048, 4096; files = {}
def avif(src, name, q, *extra):
    dst = f'{WEB}/{name}.avif'
    if not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(src): subprocess.run(['avifenc', '-q', str(q), '--qalpha', '80', '-s', '3', '-y', '444', '-j', '8', *extra, src, dst], check=True, stdout=subprocess.DEVNULL)
    return open(dst, 'rb').read()
def walk(T, n, keep):
    """triangles and points in the order a walk over the mesh meets them, which leaves little to store; the last ones (see-through) keep their order"""
    inc = [[] for _ in range(n)]; [inc[v].append(k) for k, t in enumerate(T) for v in t]; done = np.zeros(len(T), bool); done[keep:] = True; order = []
    for s in range(keep):
        if done[s]: continue
        st = [s]; done[s] = True
        while st:
            k = st.pop(); order.append(k); mine = set(T[k])
            for v in T[k]:
                for j in inc[v]:
                    if not done[j] and len(mine & set(T[j])) > 1: done[j] = True; st.append(j)
    return order
def fit(a, b):   # the turn and the shift that bring a closest to b
    ca, cb = a.mean(0), b.mean(0); U, _, V = np.linalg.svd((a - ca).T @ (b - cb)); R = V.T @ np.diag([1, 1, np.sign(np.linalg.det(V.T @ U.T))]) @ U.T; return R, cb - R @ ca
def normals(p, T, w):   # by area, across seams
    f = np.cross(p[T[:, 1]] - p[T[:, 0]], p[T[:, 2]] - p[T[:, 0]]); N = np.stack([sum(np.bincount(w[T[:, k]], f[:, c], w.max() + 1) for k in range(3)) for c in range(3)], 1); return (N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12))[w]
def frame(N, A): X = A - N * (A * N).sum(1, keepdims=True); X /= np.linalg.norm(X, axis=1, keepdims=True) + 1e-12; return np.stack([X, np.cross(N, X), N], 1)
class Out:
    def __init__(s): s.b, s.at = bytearray(), {}
    def put(s, name, a):   # differences from one to the next, split into byte planes (the same as 6_export.py)
        a = np.asarray(a, np.int64); a = a.reshape(len(a), -1); d = np.diff(a, axis=0, prepend=0); z = np.where(d >= 0, d * 2, -d * 2 - 1).astype(np.uint64); w = []; o = len(s.b)
        for k in range(a.shape[1]):
            n = max(1, (int(z[:, k].max(initial=0)).bit_length() + 7) // 8); w.append(n); by = z[:, k].astype('<u8').view(np.uint8).reshape(-1, 8); [s.b.extend(by[:, i].tobytes()) for i in range(n)]
        s.at[name] = [o, a.shape[1], w]
people = []
for who in sorted(L.P, key=lambda i: (i != 'director', not L.P[i]['teacher'])):
    p = L.P[who]; q = np.load(f'{LOOK}/{who}.npz'); T = q['t'].reshape(-1, 3).astype(int); n, cut, soft = len(q['uv']), int(q['cut']), int(q['soft']); poses = POSES + tuple(p.get('poses', ())); assert n < 65536
    order = walk(T[:cut], n, cut) + [cut + k for k in walk(T[cut:soft], n, soft - cut)] + list(range(soft, len(T))); assert sorted(order) == list(range(len(T))); T = T[order]
    new = -np.ones(n, int); c = 0
    for v in T.ravel():
        if new[v] < 0: new[v] = c; c += 1
    assert c == n, 'a point without a triangle'; back = np.argsort(new); T = new[T]; get = lambda k: q[k][back].astype(float); o = Out()
    B = np.round(get('stand_p') * PS); base = B / PS; N0 = np.round(get('stand_n') * 127); o.put('i', T.ravel()); o.put('u', np.round(get('uv') * US)); o.put('g', np.round(get('gloss') * 255)); o.put('p', B); o.put('n', N0); A0 = np.round(get('stand_a') * 63); o.put('a', A0)
    _, w = np.unique(B.astype(int), axis=0, return_inverse=True); w = w.ravel(); first = -np.ones(n, int)
    for a, b, c in T[::-1]: first[a], first[b], first[c] = b, c, a
    X = np.concatenate([get(k + '_p') for k in poses], 1); rng = np.random.default_rng(1); C = X[rng.choice(n, K, False)]
    for _ in range(30): l = ((X ** 2).sum(1)[:, None] - 2 * X @ C.T + (C ** 2).sum(1)[None]).argmin(1); C = np.array([X[l == k].mean(0) if (l == k).any() else X[rng.integers(n)] for k in range(K)])
    o.put('l', l); F0 = frame(normals(base, T, w), base[first] - base); n0 = N0 / 127; off = []
    for k in poses[1:]:
        P, R = get(k + '_p'), np.zeros((K, 7), int)
        for j in range(K):
            s = l == j; M, t = fit(base[s], P[s]) if s.sum() > 3 else (np.eye(3), np.zeros(3)); tr = np.trace(M); v = np.array([1 + tr, M[2, 1] - M[1, 2], M[0, 2] - M[2, 0], M[1, 0] - M[0, 1]])   # as a quaternion
            if v[0] < .2: E, V = np.linalg.eigh(np.array([[M[0, 0] - M[1, 1] - M[2, 2], M[1, 0] + M[0, 1], M[2, 0] + M[0, 2], M[2, 1] - M[1, 2]], [0, M[1, 1] - M[0, 0] - M[2, 2], M[2, 1] + M[1, 2], M[0, 2] - M[2, 0]], [0, 0, M[2, 2] - M[0, 0] - M[1, 1], M[1, 0] - M[0, 1]], [0, 0, 0, tr]]), UPLO='U'); v = V[:, 3][[3, 0, 1, 2]]
            R[j] = [*np.round(v / np.linalg.norm(v) * 16384), *np.round(t * 1024)]
        a, b, c, d = (R[:, :4] / np.linalg.norm(R[:, :4], axis=1, keepdims=True)).T; M = np.array([[1 - 2 * (c * c + d * d), 2 * (b * c - a * d), 2 * (b * d + a * c)], [2 * (b * c + a * d), 1 - 2 * (b * b + d * d), 2 * (c * d - a * b)], [2 * (b * d - a * c), 2 * (c * d + a * b), 1 - 2 * (b * b + c * c)]]).transpose(2, 0, 1)
        guess = np.einsum('nij,nj->ni', M[l], base) + R[l, 4:] / 1024; rest = np.round((P - guess) * PS); now = guess + rest / PS; o.put(k + ':r', R); o.put(k + ':p', rest); o.put(k + ':a', np.round(get(k + '_a') * 63) - A0)
        F1 = frame(normals(now, T, w), now[first] - now); g = np.einsum('ni,nij->nj', np.einsum('nij,nj->ni', F0, n0), F1); true = get(k + '_n'); ang = np.degrees(np.arccos(np.clip((g * true).sum(1) / (np.linalg.norm(g, axis=1) + 1e-9), -1, 1))); fix = np.round((true - g) * 31) * (ang > 7)[:, None]; o.put(k + ':n', fix)
        h = g + fix / 31; off.append(np.degrees(np.arccos(np.clip((h * true).sum(1) / (np.linalg.norm(h, axis=1) + 1e-9), -1, 1))))
    # how much room each pose takes: height, half width and how far it reaches ahead and behind
    size = {k: [round(float(v), 3) for v in (get(k + '_p')[:, 1].max(), np.abs(get(k + '_p')[:, 0]).max(), get(k + '_p')[:, 2].min(), get(k + '_p')[:, 2].max())] for k in poses}
    h = json.dumps(dict(n=n, t=len(T), cut=cut, soft=soft, k=K, at=o.at), separators=(',', ':')).encode(); files['w/' + who] = gzip.compress(struct.pack('<I', len(h)) + h + bytes(o.b), 9, mtime=0)
    files[f'w/{who}_a'] = avif(f'{LOOK}/{who}_look.png', who + '_look', 62); files[f'w/{who}_n'] = avif(f'{LOOK}/{who}_folds.png', who + '_folds', 60, '--cicp', '1/13/0'); files[f'w/{who}_f'] = avif(f'{LOOK}/faces/{who}.png', who + '_face', 60)
    people.append(dict(id=who, name=p['name'], teacher=p['teacher'], tall=p['tall'], poses=poses, size=size)); print(f"{who:10} {n:6} points {len(T):6} triangles, shape {len(files['w/' + who]) // 1024} KB, pictures {(len(files[f'w/{who}_a']) + len(files[f'w/{who}_n'])) // 1024} KB, surface off by {np.percentile(np.concatenate(off), 99):.1f} degrees at most (99 of 100)", flush=True)
files['people'] = json.dumps(people, separators=(',', ':')).encode(); idx, at = {}, 0
for k, b in files.items(): idx[k] = [at, len(b)]; at += len(b)
i = json.dumps(idx, separators=(',', ':')).encode()
with open(HERE + '/../src/data/people.bin', 'wb') as f: f.write(struct.pack('<I', len(i)) + i); [f.write(b) for b in files.values()]
print(f'{len(people)} people, {at / 1e6:.1f} MB')
