"""Intel Open Image Denoise, the library that ships inside Blender, called directly."""
import ctypes as C, glob, os, sys, numpy as np
def lib():
    b = os.environ.get('BLENDER_DIR') or next(p for p in [os.path.dirname(sys.executable)] + sorted(glob.glob(os.path.expanduser('~/.local/opt/blender-*'))) if glob.glob(p + '/lib/libOpenImageDenoise.so*'))
    for n in ('libtbb.so*', 'libOpenImageDenoise_core.so*'):
        for f in sorted(glob.glob(f'{b}/lib/{n}'))[:1]:
            try: C.CDLL(f, C.RTLD_GLOBAL)
            except OSError: pass
    return C.CDLL(sorted(glob.glob(b + '/lib/libOpenImageDenoise.so*'))[0])
def denoise(color, albedo=None, normal=None):
    """h x w x 3 float32, linear light"""
    L = lib(); P = C.c_void_p; L.oidnNewDevice.restype = L.oidnNewFilter.restype = P; L.oidnNewFilter.argtypes = [P, C.c_char_p]; L.oidnCommitDevice.argtypes = L.oidnCommitFilter.argtypes = L.oidnExecuteFilter.argtypes = [P]; L.oidnSetSharedFilterImage.argtypes = [P, C.c_char_p, P, C.c_int, C.c_size_t, C.c_size_t, C.c_size_t, C.c_size_t, C.c_size_t]; L.oidnSetFilterBool.argtypes = [P, C.c_char_p, C.c_bool]; L.oidnGetDeviceError.argtypes = [P, C.POINTER(C.c_char_p)]
    d = L.oidnNewDevice(1); L.oidnCommitDevice(d); f = L.oidnNewFilter(d, b'RT'); h, w = color.shape[:2]; keep = []; out = np.zeros((h, w, 3), np.float32)
    def im(n, a): a = np.ascontiguousarray(a, np.float32) if n != b'output' else a; keep.append(a); L.oidnSetSharedFilterImage(f, n, a.ctypes.data, 3, w, h, 0, 0, 0)
    im(b'color', color)
    if albedo is not None: im(b'albedo', albedo)
    if normal is not None: im(b'normal', normal)
    im(b'output', out); L.oidnSetFilterBool(f, b'hdr', True); L.oidnSetFilterBool(f, b'cleanAux', albedo is not None); L.oidnCommitFilter(f); L.oidnExecuteFilter(f); e = C.c_char_p()
    if L.oidnGetDeviceError(d, C.byref(e)): raise RuntimeError(e.value)
    return out
