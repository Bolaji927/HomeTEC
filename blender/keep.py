"""Re-lighting only part of the building. With ONLY=x0,z0,x1,z1 (feet on the plan; more rectangles after a ;, and a w at the end of one takes only surfaces that lie wholly within it) set, light already worked out for every surface outside that
rectangle is kept from the last run, and only the rest is baked again. Used by 3_build.py, 4_light.py and 4_volume.py."""
import os, pickle, shutil, numpy as np
ONLY = [([float(v) for v in r.rstrip('w').split(',')], r.endswith('w')) for r in os.environ['ONLY'].split(';')] if os.environ.get('ONLY') else None
def fingerprints(parts, charts, LW, LH):
    """for every light-map piece: a key made of its place, size and direction, and the parts that own it"""
    own = np.full((LH, LW), -1, np.int32); out = {}
    for i, (x, y, w, h) in enumerate(charts): own[y:y + h, x:x + w] = i
    for pi, P in enumerate(parts):
        t = P['t'][(P['uv2'][P['t']][:, :, 0] >= 0).all(1)]
        if not len(t): continue
        c = P['uv2'][t].mean(1).astype(int); k = own[c[:, 1], c[:, 0]]
        for i in np.unique(k):
            v = np.unique(t[k == i]); p = P['p'][v].astype(float); x, y, w, h = charts[i]; q = np.round(p, 2); f = np.lexsort((q[:, 2], q[:, 1], q[:, 0]))[0]
            out[i] = ((w, h, *q.min(0), *q.max(0), *np.round(P['n'][v].mean(0), 1), *np.round((P['uv2'][v[f]] - [x, y]).astype(float), 0)), pi, p.min(0), p.max(0))
    return out
def begin(work):
    """puts the last finished run aside: scene_lit.pkl is the building as it was when its light was baked"""
    old = work + '/old'; os.makedirs(old, exist_ok=True); lit = work + '/scene_lit.pkl'
    if os.path.exists(old + '/scene.pkl') and os.path.getmtime(old + '/scene.pkl') >= os.path.getmtime(lit): return
    shutil.copy2(lit, old + '/scene.pkl')
    for f in os.listdir(work):
        if (f.startswith('lm_') and f.endswith('.npy')) or (f.startswith('vol') and f.endswith('.f32')): shutil.copy(f'{work}/{f}', old)
def match(work, parts, charts, LW, LH):
    """-> [(old x, old y, new x, new y, w, h)] for pieces to copy, and the set of parts that need baking"""
    O = pickle.load(open(work + '/old/scene.pkl', 'rb')); a = {}
    for i, (k, *_ ) in fingerprints(O['parts'], O['charts'], O['LW'], O['LH']).items(): a.setdefault(k, []).append(i)
    copy, todo, inside, lost = [], set(), 0, 0
    for i, (k, pi, lo, hi) in fingerprints(parts, charts, LW, LH).items():
        near = any((lo[0] > x0 and hi[0] < x1 and lo[2] > z0 and hi[2] < z1) if whole else (hi[0] > x0 and lo[0] < x1 and hi[2] > z0 and lo[2] < z1) for (x0, z0, x1, z1), whole in ONLY); inside += near
        if near or not a.get(k): todo.add(pi); lost += not near; continue
        j = a[k].pop(0); copy.append((*O['charts'][j][:2], *charts[i]))
    print(f'light kept for {len(copy)} pieces; {inside} inside the rectangle and {lost} changed elsewhere to bake, in {len(todo)} parts')
    np.save(work + '/keep.npy', np.array(copy, np.int32)); return todo
def paste(work, name, a):
    """fills the kept pieces of a freshly baked page (rows from the top)"""
    o = np.load(f'{work}/old/{name}'); 
    for ox, oy, x, y, w, h in np.load(work + '/keep.npy'): a[y:y + h, x:x + w] = o[oy:oy + h, ox:ox + w]
    return a
