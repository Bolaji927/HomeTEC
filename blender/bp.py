"""Reads the exported blueprint into numpy arrays. Coordinates stay in feet, y up, exactly as in the walkthrough; Blender gets (x, -z, y)."""
import json, os, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); WORK = os.environ.get('WORK', os.path.join(HERE, 'work'))
class Blueprint:
    def __init__(s):
        s.j = json.load(open(os.path.join(WORK, 'blueprint.json'))); s.buf = open(os.path.join(WORK, 'blueprint.bin'), 'rb').read(); s.mats, s.nodes, s.meshes = s.j['mats'], s.j['nodes'], s.j['meshes']; s._g = {}
    def geo(s, i):
        if i not in s._g:
            g = s.j['geos'][i]; f = lambda o, n, k: np.frombuffer(s.buf, np.float32, n * k, o).reshape(n, k)
            s._g[i] = (f(g['p'], g['nv'], 3), f(g['n'], g['nv'], 3), f(g['u'], g['nv'], 2) if g['u'] >= 0 else np.zeros((g['nv'], 2), np.float32), np.frombuffer(s.buf, np.uint32, g['ni'], g['i']).reshape(-1, 3))
        return s._g[i]
    def world(s, m):
        """positions, normals, uv, triangles of one part in world space"""
        p, n, u, t = s.geo(m['g']); M = np.array(m['m']).reshape(4, 4).T; A = M[:3, :3]; q = p @ A.T + M[:3, 3]; k = n @ np.linalg.inv(A); k /= np.maximum(np.linalg.norm(k, axis=1, keepdims=True), 1e-9)
        return q.astype(np.float32), k.astype(np.float32), u, (t[:, ::-1] if np.linalg.det(A) < 0 else t)
def mat4(m): return np.array(m).reshape(4, 4).T
