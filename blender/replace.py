"""Which detailed model stands in for which marker of the blueprint, which small blueprint props are swapped by place, and the extra props that dress the rooms."""
import math, numpy as np
HP = math.pi / 2
def T(x=0, y=0, z=0, ry=0, k=1, rx=0, rz=0):
    c, s = math.cos(ry), math.sin(ry); R = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    if rx: a, b = math.cos(rx), math.sin(rx); R = R @ np.array([[1, 0, 0], [0, a, -b], [0, b, a]])
    if rz: a, b = math.cos(rz), math.sin(rz); R = R @ np.array([[a, -b, 0], [b, a, 0], [0, 0, 1]])
    M = np.eye(4); M[:3, :3] = R * k; M[:3, 3] = (x, y, z); return M
def unit(M): M = M.copy(); M[:3, :3] /= np.linalg.norm(M[:3, :3], axis=0); return M
CLOTH = {'g0': 0xd39836, 'g1': 0xb0583a, 'g2': 0x7f9c88, 'g3': 0x2c4a68}; CAFE = {8230275: 0x7d9583, 13208124: 0xcf8f3a}
fab = lambda c, ns=1.2: dict(c=c, surf='weave', r=1., ns=ns)
count = {}
def turn(k, L): i = count.get(k, 0); count[k] = i + 1; return L[i % len(L)]
def replace(n, S):
    k, a = n['key'], n['args'] or []; M = np.array(n['m'], float).reshape(4, 4).T; U = unit(M); bp = lambda q: {'bp': next(i for i, m in enumerate(S.B.mats) if m['uuid'] == q['mat'])}
    if k.startswith('task-'): f = S.node_mats(n['id'], 'weave'); return [('task', U, {'fab': {'bp': f[0]}} if f else {})]
    if k == 'fold-table': return [('fbase', U, {}), ('ftop', U @ T(0, 2.24), {}), ('fpanel', U @ T(0, 0, -.34), {})]
    if k == 'nest-chair': return [('nchair', U, {'net': {'bp': next(i for i, m in enumerate(S.B.mats) if m['tr'] and (m.get('rep') or [1])[0] == 11)}}), ('nseat', U @ T(0, 1.42, .20), {})]
    if k == 'teacher': return [('teacher', U, {})]
    if k == 'meet': return [('meet', U, {})]
    if k.startswith('cafe-') and k != 'cafe-table': return [('cafe', U, {'fab': fab(CAFE[int(k[5:])], 1.)})]
    if k.startswith('guest-'): return [('guest', U, {'fab': fab(CLOTH[k[6:]])})]
    if k == 'sofa': return [('sofa', U, {})]
    if k == 'mug': return [('mug', M @ T(*a[:3], a[4] or 0), {'body': bp(a[3])})]
    if k == 'penCup': return [('pencup', M @ T(*a[:3]), {})]
    if k == 'gear': G = M @ T(*a[:4]); return [('gear', G, {}), ('mug', G @ T(1.62, 0, -.32, .6), {'body': bp(a[4])}), ('pencup', G @ T(-1.62, 0, -.42), {})]
    if k == 'laptop': return [('laptop', M @ T(*a[:4]), {'screen': bp(a[4])})]
    if k == 'plant-fig': return [('fig', M, {})]
    if k == 'plant-fern': return [(turn(k, ['fern1', 'fern2']), U @ T(k=.95), {})] if M[2, 3] > 3 else [(turn('wc', ['leafy2', 'succulent', 'leafy1', 'leafy3']), U @ T(k=.8), {})]
    if k == 'plant-pothos': return [(turn(k, ['leafy1', 'fern1', 'leafy3', 'leafy2', 'fern2']), U @ T(k=.85), {})]
    if k == 'plant-snake': return [(turn(k, ['succulent', 'leafy3']), U @ T(k=1.05), {})]
    if k in ('tree0', 'tree1', 'tree2'): return [(k, M @ T(k=.95), {})]
    if k == 'tool-wrench': return [(turn(k + ' office' if M[0, 3] < 24 else k, ['wrench', 'wrench', 'ratchet']), M, {})]
    if k == 'tool-tape': return [('tape', M @ T(0, -.26, .09), {})]
    if k in ('tool-hammer', 'tool-pliers', 'tool-driver', 'tool-saw'): return [(k[5:], M, {})]
    if k == 'drill': return [('drill', M @ T(*a[:4]), {})]
    if k == 'clock': r = 2 * (a[4] if len(a) > 4 and a[4] else .55); return [('clock', M @ T(0, 0, .062 * r, k=r), {})]
    return None

# small props of the blueprint that are taken out by place (x0, y0, z0, x1, y1, z1): their centre has to lie inside
ERASE = [(-9.05, 3.06, 20.7, -7.75, 3.8, 22.05),      # kitchen fruit bowl
         (80.95, 2.03, 3.45, 82.3, 2.95, 6.95), (80.95, .6, 3.45, 82.3, 1.7, 6.95),   # bottles and jugs on the janitorial shelf
         (79.1, .1, 4.7, 80.45, 2.2, 6.1),            # wet floor sign
         (95.7, 3.1, 53.4, 96.3, 3.85, 54.55)]        # glue bottles on the workshop bench
def erased(lo, hi): c = (lo + hi) / 2; return any(all(b[i] < c[i] < b[i + 3] for i in range(3)) and (hi - lo).max() < 2.6 for b in ERASE)

def extras(drop, wall):
    """drop(x, y, z): height of the first surface under a point; wall(x, y, z, dx, dz): the point where a sideways ray meets a wall"""
    o = []; put = lambda a, M, free=False: o.append(dict(asset=a, m=M, slots={}, tags=['free'] if free else None, piece=free or None, grp=None))
    on = lambda a, x, y, z, ry=0, k=1, free=False, **q: put(a, T(x, drop(x, y, z), z, ry, k, **q), free)
    # kitchen: a real fruit bowl, lemons on a chopping board
    y = drop(-8.4, 4, 21.37); put('bowl', T(-8.4, y, 21.37, .5, 2.5)); [put(a, T(-8.4 + dx, y + dy, 21.37 + dz, r, k, rx=t)) for a, dx, dy, dz, r, k, t in (('apple', -.2, .17, .1, .4, 1, .2), ('apple', .17, .17, .16, 2, .95, -.3), ('lemon', .02, .2, -.24, 1, 1.05, 1.4), ('lime', -.22, .24, -.17, 2.3, 1.05, 1.2), ('lime', .25, .24, -.12, .3, 1, 1.5), ('apple', .0, .36, .0, 3, 1, .15), ('lemon', -.02, .34, .27, 2.6, 1, 1.5))]
    # janitorial shelf, facing the aisle (-x)
    J = lambda lx, y, lz, ry=0: T(82.355 - lz, y, 3.4 + lx, -HP + ry)
    for i in range(4): put('cleaner3', J(.5 + .86 * i, .5, .85, .1 * (i % 3 - 1)))
    for i in range(7): put(('cleaner1', 'cleaner4', 'cleaner2', 'cleaner4', 'cleaner1', 'cleaner2', 'cleaner4')[i], J(.42 + .46 * i, 2., 1.08, .12 * (i % 3 - 1)))
    for i in range(6): put(('cleaner2', 'cleaner4', 'cleaner1')[i % 3], J(.6 + .48 * i, 2., .5, .1 * (i % 2)))
    put('sign', T(79.78, 0, 5.4, .25))
    # workshop benches
    E = lambda lx, lz: (96.62 - lz, 4.2, 45.35 + lx); S_ = lambda lx, lz: (94.47 - lx, 4.2, 65.12 - lz)
    on('lube', *E(8.25, .7), -HP); on('spray', *E(8.75, .8), -HP + .2); on('vice', *E(11.3, 1.62), -HP); on('torch', *E(12.6, .85), -HP + .4)
    on('spray', *S_(5.1, .9), math.pi + .15); on('lube', *S_(5.75, .8), 3.4); on('gloves', *S_(8.3, 1.2), 2.4)
    on('plane', 79.2, 4, 50.55, .5, free='bench0/top'); on('tape', 79.0, 4, 52.1, 2.2, free='bench0/top'); on('gloves', 88.4, 4, 50.35, .9, free='bench1/top'); on('clipboard', 88.3, 4, 55.2, .25, free='bench1/top')
    # fire alarm pulls by the workshop door
    for x, y, z, dx, dz in ((86.35, 4.0, 42, 0, 1),):
        q = wall(x, y, z, dx, dz)
        if q is not None: put('alarm', T(q[0] - dx * .045, y, q[2] - dz * .045, math.atan2(-dx, -dz)))
    return o
