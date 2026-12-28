"""Half-size copies of the surface pictures, for the hosted page: the building opens with these and puts on the full ones as they arrive. Run after 6_export.py.
   python3 small.py      reads src/data/hometec.bin, writes src/data/small.bin (needs ffmpeg)"""
import json, os, struct, subprocess, gzip; from concurrent.futures import ThreadPoolExecutor
D = os.path.dirname(os.path.abspath(__file__)) + '/../src/data/'; b = open(D + 'hometec.bin', 'rb').read(); n = struct.unpack('<I', b[:4])[0]; ix = json.loads(b[4:4 + n])
def small(k):
    o, l = ix[k]; p = b[4 + n + o:4 + n + o + l]; t = '/tmp/small-' + str(os.getpid()) + '-' + k.replace('/', '_')
    open(t, 'wb').write(p); r = subprocess.run(['ffmpeg', '-v', 'error', '-threads', '1', '-i', t, '-frames:v', '1', '-vf', "scale='max(8,trunc(iw/2))':'max(8,trunc(ih/2))':flags=area", '-c:v', 'libwebp', '-quality', '72', '-compression_level', '6', '-f', 'webp', '-'], capture_output=True); os.unlink(t); return k, r.stdout if not r.returncode else b'', l
names = [k for k in ix if k == 'atlas_a' or k.startswith('i/') or (k.startswith('s/') and k.endswith('_a'))]
out, index, o = [], {}, 0
with ThreadPoolExecutor(6) as P:
    for k, p, l in P.map(small, names):
        if p and len(p) < l * .6 and l > 6000: index[k] = [o, len(p)]; out.append(p); o += len(p)   # tiny pictures are sent as they are
h = json.dumps(index, separators=(',', ':')).encode(); open(D + 'small.bin', 'wb').write(struct.pack('<I', len(h)) + h + b''.join(out)); print(len(index), 'of', len(names), 'pictures,', o >> 10, 'KB instead of', sum(ix[k][1] for k in index) >> 10)
