// Offline light baker for the HomeTEC walkthrough: a small multi-threaded path tracer.
// Reads the building as triangles (scene.bin, written by 4_volume.py) and writes, for each light layer, a volume of incoming light for
// every point in the building. Furniture, doors and the lift are lit from it; walls, floors and cabinets have the finer Cycles light map.
//   g++ -O3 -march=native -ffast-math -std=c++20 -pthread volume.cpp -o volume
//   ./volume scene.bin outdir variant samples        variant: 0 everything, 1 centre tables hidden, 2 empty room
//   ./volume scene.bin outdir variant 0 lmtris.bin width height     how much of every light-map texel is hidden inside other parts (buried<variant>.u8)
#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <string>
#include <thread>
#include <vector>
using std::vector;
struct V { float x = 0, y = 0, z = 0; V() {} V(float a, float b, float c) : x(a), y(b), z(c) {} explicit V(float a) : x(a), y(a), z(a) {}
  V operator+(V o) const { return {x + o.x, y + o.y, z + o.z}; } V operator-(V o) const { return {x - o.x, y - o.y, z - o.z}; } V operator*(V o) const { return {x * o.x, y * o.y, z * o.z}; } V operator*(float s) const { return {x * s, y * s, z * s}; }
  V &operator+=(V o) { x += o.x; y += o.y; z += o.z; return *this; } float operator[](int i) const { return i == 0 ? x : i == 1 ? y : z; } };
static float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static V norm(V a) { float l = std::sqrt(dot(a, a)); return l > 0 ? a * (1 / l) : V(0, 1, 0); }
static V vmin(V a, V b) { return {std::min(a.x, b.x), std::min(a.y, b.y), std::min(a.z, b.z)}; }
static V vmax(V a, V b) { return {std::max(a.x, b.x), std::max(a.y, b.y), std::max(a.z, b.z)}; }
static float lum(V c) { return c.x * 0.2126f + c.y * 0.7152f + c.z * 0.0722f; }
constexpr float PI = 3.14159265f;

struct Rng { uint64_t s; explicit Rng(uint64_t k) : s(k * 0x9E3779B97F4A7C15ull + 0x1234567) { next(); next(); } uint32_t next() { uint64_t o = s; s = o * 6364136223846793005ull + 1442695040888963407ull; uint32_t x = ((o >> 18) ^ o) >> 27, r = o >> 59; return (x >> r) | (x << ((-r) & 31)); } float f() { return (next() >> 8) * (1.f / 16777216.f); } };

struct Mat { V albedo, emit; };
struct Tri { V a, e1, e2; int m; bool two; };
struct Node { V lo; int left; V hi; int count; };   // count > 0: leaf, `left` is the first triangle
static vector<Tri> T; static vector<Mat> MT; static vector<Node> N;

static void build() {
  int n = T.size(); vector<V> c(n), lo(n), hi(n); vector<int> id(n);
  for (int i = 0; i < n; i++) { V a = T[i].a, b = a + T[i].e1, d = a + T[i].e2; lo[i] = vmin(a, vmin(b, d)); hi[i] = vmax(a, vmax(b, d)); c[i] = (lo[i] + hi[i]) * 0.5f; id[i] = i; }
  N.reserve(n * 2); N.push_back({}); struct J { int node, b, e; }; vector<J> st{{0, 0, n}};
  while (!st.empty()) { J j = st.back(); st.pop_back(); V L(1e30f), H(-1e30f), CL(1e30f), CH(-1e30f); for (int i = j.b; i < j.e; i++) { int t = id[i]; L = vmin(L, lo[t]); H = vmax(H, hi[t]); CL = vmin(CL, c[t]); CH = vmax(CH, c[t]); }
    Node &nd = N[j.node]; nd.lo = L; nd.hi = H; int cnt = j.e - j.b; auto leaf = [&] { N[j.node].left = j.b; N[j.node].count = cnt; }; if (cnt <= 3) { leaf(); continue; }
    float best = 1e30f; int ba = -1, bs = 0; constexpr int B = 16; auto area = [](V l, V h) { V d = h - l; return d.x * d.y + d.y * d.z + d.z * d.x; };
    for (int a = 0; a < 3; a++) { float w = CH[a] - CL[a]; if (w < 1e-6f) continue; int bc[B] = {}; V bl[B], bh[B]; for (int i = 0; i < B; i++) { bl[i] = V(1e30f); bh[i] = V(-1e30f); } float k = B * 0.9999f / w;
      for (int i = j.b; i < j.e; i++) { int t = id[i], q = (c[t][a] - CL[a]) * k; bc[q]++; bl[q] = vmin(bl[q], lo[t]); bh[q] = vmax(bh[q], hi[t]); }
      float ra[B]; int rc[B]; V l(1e30f), h(-1e30f); int s = 0; for (int i = B - 1; i > 0; i--) { l = vmin(l, bl[i]); h = vmax(h, bh[i]); s += bc[i]; ra[i] = s ? area(l, h) : 0; rc[i] = s; }
      l = V(1e30f); h = V(-1e30f); s = 0; for (int i = 0; i < B - 1; i++) { l = vmin(l, bl[i]); h = vmax(h, bh[i]); s += bc[i]; if (!s || !rc[i + 1]) continue; float co = area(l, h) * s + ra[i + 1] * rc[i + 1]; if (co < best) { best = co; ba = a; bs = i; } } }
    int m; if (ba < 0 || (best > area(L, H) * cnt && cnt <= 8)) { if (cnt <= 8) { leaf(); continue; } m = (j.b + j.e) / 2; } else { float w = CH[ba] - CL[ba], k = B * 0.9999f / w; m = std::partition(id.begin() + j.b, id.begin() + j.e, [&](int t) { return int((c[t][ba] - CL[ba]) * k) <= bs; }) - id.begin(); }
    int l = N.size(); N.push_back({}); N.push_back({}); N[j.node].left = l; N[j.node].count = 0; st.push_back({l, j.b, m}); st.push_back({l + 1, m, j.e}); }
  vector<Tri> o(n); for (int i = 0; i < n; i++) o[i] = T[id[i]]; T.swap(o);
}
struct Hit { float t; int tri; };
template <bool ANY> static bool trace(V o, V d, float tmax, Hit &h) {
  V inv(1 / (std::fabs(d.x) < 1e-9f ? 1e-9f : d.x), 1 / (std::fabs(d.y) < 1e-9f ? 1e-9f : d.y), 1 / (std::fabs(d.z) < 1e-9f ? 1e-9f : d.z)); h.t = tmax; h.tri = -1; int st[64], sp = 0, cur = 0;
  auto box = [&](const Node &n) { float x0 = (n.lo.x - o.x) * inv.x, x1 = (n.hi.x - o.x) * inv.x, y0 = (n.lo.y - o.y) * inv.y, y1 = (n.hi.y - o.y) * inv.y, z0 = (n.lo.z - o.z) * inv.z, z1 = (n.hi.z - o.z) * inv.z; float a = std::max(std::max(std::min(x0, x1), std::min(y0, y1)), std::max(std::min(z0, z1), 0.f)), b = std::min(std::min(std::max(x0, x1), std::max(y0, y1)), std::min(std::max(z0, z1), h.t)); return a <= b ? a : 1e30f; };
  for (;;) { const Node &n = N[cur];
    if (n.count) { for (int i = n.left; i < n.left + n.count; i++) { const Tri &t = T[i]; V p = cross(d, t.e2); float det = dot(t.e1, p); if (std::fabs(det) < 1e-12f) continue; float id = 1 / det; V s = o - t.a; float u = dot(s, p) * id; if (u < 0 || u > 1) continue; V q = cross(s, t.e1); float v = dot(d, q) * id; if (v < 0 || u + v > 1) continue; float k = dot(t.e2, q) * id; if (k > 1e-4f && k < h.t) { h.t = k; h.tri = i; if (ANY) return true; } } }
    else { float a = box(N[n.left]), b = box(N[n.left + 1]); int l = n.left, r = l + 1; if (a > b) { std::swap(a, b); std::swap(l, r); } if (a < 1e29f) { if (b < 1e29f) st[sp++] = r; cur = l; continue; } }
    if (!sp) break; cur = st[--sp]; }
  return h.tri >= 0;
}
static bool open(V a, V d, float dist) { Hit h; return !trace<true>(a, d, dist, h); }

// ---------- lights ----------
enum { ELEC, SKY, SUN1, SUN2, LAYERS };
struct Acc { V c[LAYERS]; };
struct Lamp { V a, e1, e2, n, L; float area; }; static vector<Lamp> lamps;
// which lamps matter where: one running total per 4 ft square of the plan, weighted by power, distance and how much of the lamp can be seen from there
constexpr int GX = 32, GZ = 17; static vector<float> lcdf[GX * GZ]; static vector<float> lprob[GX * GZ];
static int cell(V p) { return std::clamp(int((p.z) / 4), 0, GZ - 1) * GX + std::clamp(int((p.x + 12) / 4), 0, GX - 1); }
struct Portal { V o, u, v, n; float area; }; static vector<Portal> portals; static float parea = 0;
static V sunDir[2], sunCol[2];   // direction to the sun, irradiance on a surface facing it
static V skyRad(V d) { float e = std::max(d.y, 0.f); return V(0.78f, 0.89f, 1.0f) * (1.5f - 0.5f * std::sqrt(e)); }
static bool inside(V p) { return p.x > -11.6f && p.x < 115.2f && p.z > 0.f && p.z < 67.0f && p.y < 12.4f && p.y > -3.02f && !(p.x < -0.4f && p.z > 30.95f) && !(p.z < 17.2f && p.x < -0.7f * p.z + 0.02f); }

// the dark space above the hung ceilings, which nobody sees
static bool attic(V p) { return p.y > 9.02f && !(p.x > 29.6f && p.x < 82.6f && p.z < 20.6f) && !(p.x > 24.8f && p.x < 29 && p.z > 11.7f && p.z < 19.9f) && !(p.x > 88.8f && p.x < 93 && p.z > 11.8f && p.z < 20); }
static V cosDir(V n, Rng &r) { float a = r.f() * 2 * PI, u = r.f(), s = std::sqrt(u); V t = norm(std::fabs(n.y) < 0.9f ? cross(n, V(0, 1, 0)) : cross(n, V(1, 0, 0))), b = cross(n, t); return norm(t * (std::cos(a) * s) + b * (std::sin(a) * s) + n * std::sqrt(std::max(0.f, 1 - u))); }

// light arriving straight from lamps and window openings at p, as radiance times solid angle, handed to f(direction, layer, value)
static V tame(V c, float k) { float m = std::max(c.x, std::max(c.y, c.z)); return m > k ? c * (k / m) : c; }   // a rare huge sample would show up as a bright speck
template <class F> static void direct(V p, V n, bool sphere, Rng &r, int nl, F f) {
  const int ce = cell(p); const auto &cdf = lcdf[ce];
  for (int k = 0; k < nl; k++) { float u = r.f() * cdf.back(); int i = std::lower_bound(cdf.begin(), cdf.end(), u) - cdf.begin(); i = std::min(i, (int)lamps.size() - 1); const Lamp &L = lamps[i]; float a = r.f(), b = r.f(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
    V d = L.a + L.e1 * a + L.e2 * b - p; float d2 = dot(d, d), dl = std::sqrt(d2); d = d * (1 / dl); float cl = std::fabs(dot(d, L.n)); if (cl < 1e-4f || (!sphere && dot(d, n) <= 0)) continue; float pdf = lprob[ce][i] / L.area; if (pdf <= 0) continue; float w = cl / (std::max(d2, 0.02f) * pdf * nl); if (open(p, d, dl - 0.006f)) f(d, ELEC, L.L * w); }
  { float u = r.f() * parea; size_t i = 0; while (i + 1 < portals.size() && u > portals[i].area) u -= portals[i++].area; const Portal &P = portals[i]; V d = P.o + P.u * r.f() + P.v * r.f() - p; float d2 = dot(d, d), dl = std::sqrt(d2); d = d * (1 / dl); float cl = dot(d, P.n); if (cl > 1e-3f && (sphere || dot(d, n) > 0) && d.y > 0.004f && open(p, d, 900)) f(d, SKY, skyRad(d) * (cl * parea / std::max(d2, 0.05f))); }
}
static V jitter(V d, float s, Rng &r) { return norm(d + V(r.f() - 0.5f, r.f() - 0.5f, r.f() - 0.5f) * s); }
// light leaving a surface point toward the viewer, one bounce at a time
static Acc shade(V p, V d, Rng &r, int depth, bool &back, float &dist, bool countLamp) {
  Acc out; V thr(1); back = false; dist = 1e9f;
  for (int k = 0; k < depth; k++) {
    Hit h; if (!trace<false>(p, d, 1200, h)) { if (!inside(p)) out.c[SKY] += thr * skyRad(d); break; }   // from indoors the sky is gathered through the openings instead
    const Tri &t = T[h.tri]; const Mat &m = MT[t.m]; V ng = norm(cross(t.e1, t.e2)); bool bf = dot(ng, d) > 0; if (!k) { back = bf && !t.two; dist = h.t; } if (bf) ng = ng * -1.f; if (lum(m.emit) > 0) { if (!k && countLamp) out.c[ELEC] += thr * m.emit; break; }
    V q = p + d * h.t + ng * 0.004f; V al = m.albedo;
    for (int s = 0; s < 2; s++) { V sd = jitter(sunDir[s], 0.02f, r); float c = dot(ng, sd); if (c > 0 && open(q, sd, 900)) out.c[SUN1 + s] += tame(thr * al * sunCol[s] * (c / PI), 8); }
    if (!inside(q)) { out.c[SKY] += thr * al * V(0.75f, 0.85f, 0.95f) * (0.5f + 0.5f * ng.y); break; }   // outdoors: open sky, no need to follow further
    direct(q, ng, false, r, 1, [&](V w, int layer, V L) { out.c[layer] += tame(thr * al * L * (dot(w, ng) / PI), 6); });
    thr = thr * al; if (k > 1) { float pc = std::min(0.95f, std::max(thr.x, std::max(thr.y, thr.z))); if (r.f() > pc) break; thr = thr * (1 / pc); } p = q; d = cosDir(ng, r);
  }
  return out;
}

int main(int argc, char **argv) {
  if (argc < 5) return puts("volume scene.bin outdir variant samples"), 1; auto t0 = std::chrono::steady_clock::now(); auto secs = [&] { return std::chrono::duration<float>(std::chrono::steady_clock::now() - t0).count(); };
  std::string out = argv[2]; int variant = atoi(argv[3]), spp = atoi(argv[4]);
  { FILE *f = fopen(argv[1], "rb"); if (!f) return puts("no scene"), 1; int32_t hd[4]; auto rd = [&](void *p, size_t n) { if (fread(p, 1, n, f) != n) { puts("short scene file"); exit(1); } };   // materials, triangles, portals, unused
    rd(hd, 16); float sd[12]; rd(sd, 48); for (int i = 0; i < 2; i++) { sunDir[i] = norm(V(sd[i * 6], sd[i * 6 + 1], sd[i * 6 + 2])); sunCol[i] = V(sd[i * 6 + 3], sd[i * 6 + 4], sd[i * 6 + 5]); }
    vector<float> mf(hd[0] * 6), pf(hd[2] * 9), v(size_t(hd[1]) * 9); vector<int32_t> mi(hd[1]); rd(mf.data(), mf.size() * 4); rd(pf.data(), pf.size() * 4); rd(v.data(), v.size() * 4); rd(mi.data(), mi.size() * 4); fclose(f);
    for (int i = 0; i < hd[0]; i++) { float *q = &mf[i * 6]; MT.push_back({V(q[0], q[1], q[2]), V(q[3], q[4], q[5])}); }
    for (int i = 0; i < hd[2]; i++) { float *q = &pf[i * 9]; Portal P; P.o = V(q[0], q[1], q[2]); P.u = V(q[3], q[4], q[5]); P.v = V(q[6], q[7], q[8]); V c = cross(P.u, P.v); P.area = std::sqrt(dot(c, c)); P.n = norm(c); parea += P.area; portals.push_back(P); }
    for (int i = 0; i < hd[1]; i++) { int tag = mi[i] >> 24; if ((variant == 1 && tag == 2) || (variant == 2 && tag)) continue; float *q = &v[size_t(i) * 9]; V a(q[0], q[1], q[2]), b(q[3], q[4], q[5]), c(q[6], q[7], q[8]); Tri t{a, b - a, c - a, mi[i] & 0x7fffff, bool(mi[i] & 0x800000)}; V n = cross(t.e1, t.e2); float ar = std::sqrt(dot(n, n)) / 2; if (ar < 1e-9f) continue; T.push_back(t);
      const Mat &m = MT[t.m]; if (lum(m.emit) > 0 && inside((a + b + c) * (1 / 3.f))) lamps.push_back({t.a, t.e1, t.e2, norm(n), m.emit, ar}); } }
  build(); printf("variant %d: %zu triangles, %zu lamp triangles, %zu openings, tree ready at %.1f s\n", variant, T.size(), lamps.size(), portals.size(), secs()); fflush(stdout);

  auto parallel = [&](int n, auto fn) { std::atomic<int> i{0}; vector<std::thread> th; for (unsigned k = 0; k < std::thread::hardware_concurrency(); k++) th.emplace_back([&] { for (int j; (j = i++) < n;) fn(j); }); for (auto &t : th) t.join(); };
  parallel(GX * GZ, [&](int c) { Rng r(c + 99); auto &cdf = lcdf[c], &pr = lprob[c]; cdf.resize(lamps.size()); pr.resize(lamps.size()); const float cx = -12 + (c % GX + 0.5f) * 4, cz = (c / GX + 0.5f) * 4; double sum = 0;
    for (size_t i = 0; i < lamps.size(); i++) { const Lamp &L = lamps[i]; V m = L.a + (L.e1 + L.e2) * (1 / 3.f); float d2 = (m.x - cx) * (m.x - cx) + (m.z - cz) * (m.z - cz); int seen = 0; const int tries = d2 < 3600 ? 10 : 2; for (int k = 0; k < tries; k++) { V p(cx + (r.f() - 0.5f) * 4, 0.3f + r.f() * 8, cz + (r.f() - 0.5f) * 4), d = m - p; float l = std::sqrt(dot(d, d)); d = d * (1 / l); if (open(p, d, l - 0.02f)) seen++; }
      float w = lum(L.L) * L.area / (d2 + 9) * (seen / float(tries) + 0.004f); pr[i] = w; sum += w; cdf[i] = sum; }
    for (auto &q : pr) q /= sum; }); printf("lamp visibility at %.1f s\n", secs());
  if (argc > 7) {   // hidden texels: shoot a few rays from 36 spots in each one; seeing the inside of something means the spot is covered
    const int W = atoi(argv[6]), H = atoi(argv[7]); struct LT { V p[3]; float uv[6]; }; vector<LT> L; { FILE *f = fopen(argv[5], "rb"); fseek(f, 0, SEEK_END); L.resize(ftell(f) / sizeof(LT)); rewind(f); if (fread(L.data(), sizeof(LT), L.size(), f) != L.size()) return 1; fclose(f); }
    vector<uint8_t> o(size_t(W) * H, 0); parallel(L.size(), [&](int i) { const LT &t = L[i]; const float *q = t.uv; float ax = q[2] - q[0], ay = q[3] - q[1], bx = q[4] - q[0], by = q[5] - q[1], det = ax * by - bx * ay; if (std::fabs(det) < 1e-9f) return; V e1 = t.p[1] - t.p[0], e2 = t.p[2] - t.p[0], n = norm(cross(e1, e2)); Rng r(i + 7);
      int x0 = std::max(0, int(std::floor(std::min({q[0], q[2], q[4]})))), x1 = std::min(W - 1, int(std::max({q[0], q[2], q[4]}))), y0 = std::max(0, int(std::floor(std::min({q[1], q[3], q[5]})))), y1 = std::min(H - 1, int(std::max({q[1], q[3], q[5]})));
      for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) { auto bc = [&](float u, float v, float &a, float &b) { u -= q[0]; v -= q[1]; a = (u * by - v * bx) / det; b = (v * ax - u * ay) / det; }; float a, b; bc(x + 0.5f, y + 0.5f, a, b); if (a < -1e-3f || b < -1e-3f || a + b > 1.001f) continue; int bad = 0;
        for (int s = 0; s < 36; s++) { bc(x + (s % 6 + r.f()) / 6, y + (s / 6 + r.f()) / 6, a, b); V p = t.p[0] + e1 * a + e2 * b + n * 0.0015f; if (attic(p)) { bad++; continue; } int in = 0; for (int k = 0; k < 5; k++) { Hit h; V d = cosDir(n, r); if (!trace<false>(p, d, 60, h)) continue; const Tri &g = T[h.tri]; if (h.t < 0.012f || (!g.two && dot(cross(g.e1, g.e2), d) > 0)) in++; } if (in >= 3) bad++; }
        o[size_t(y) * W + x] = 1 + bad; } });
    FILE *f = fopen((out + "/buried" + std::to_string(variant) + ".u8").c_str(), "wb"); fwrite(o.data(), 1, o.size(), f); fclose(f); printf("hidden texels found at %.1f s\n", secs()); return 0; }
  auto save = [&](const std::string &name, const vector<float> &d) { FILE *f = fopen((out + "/" + name).c_str(), "wb"); fwrite(d.data(), 4, d.size(), f); fclose(f); };

  // ---------- volume: average radiance (rgb), its direction (xyz, relative to brightness), validity ----------
  const int NX = 256, NY = 20, NZ = 136; const float X0 = -12, Y0 = -2.7f, Z0 = 0, SX = 0.5f, SY = 0.75f, SZ = 0.5f;
  { vector<float> vol(size_t(NX) * NY * NZ * (LAYERS * 6 + 1)); const int W = LAYERS * 6 + 1;
    float R4[4] = {-1e9f, -1e9f, 1e9f, 1e9f}; if (const char *e = getenv("ONLY"); e && sscanf(e, "%f,%f,%f,%f", R4, R4 + 1, R4 + 2, R4 + 3) == 4) {   // only this rectangle is traced again, the rest is kept from the last run
      FILE *f = fopen((out + "/vol" + std::to_string(variant) + ".f32").c_str(), "rb"); if (!f || fread(vol.data(), 4, vol.size(), f) != vol.size()) return puts("no earlier volume to keep"), 1; fclose(f); }
    parallel(NZ * NY, [&](int job) { int y = job % NY, z = job / NY; for (int x = 0; x < NX; x++) { V p(X0 + (x + 0.5f) * SX, Y0 + (y + 0.5f) * SY, Z0 + (z + 0.5f) * SZ); float *o = &vol[(size_t(z) * NY * NX + size_t(y) * NX + x) * W]; if (p.x < R4[0] || p.z < R4[1] || p.x > R4[2] || p.z > R4[3]) continue; std::fill(o, o + W, 0.f); if (!inside(p)) continue; Rng r(uint64_t(z) * 1000003 + y * 10007 + x + 1);
        V R0[LAYERS], R1[LAYERS][3]; int bad = 0, n = 0; auto add = [&](V d, int l, V L) { R0[l] += L; R1[l][0] += L * d.x; R1[l][1] += L * d.y; R1[l][2] += L * d.z; };
        float rot = r.f(); for (int s = 0; s < spp; s++) { float u = 1 - 2 * (s + r.f()) / spp, a = 2 * PI * std::fmod(s * 0.6180339887f + rot, 1.f), k = std::sqrt(std::max(0.f, 1 - u * u)); V d(std::cos(a) * k, u, std::sin(a) * k); bool back; float dist; Acc c = shade(p, d, r, 5, back, dist, false); n++; if (back) bad++; if (s == 48 && bad > 24) break;
          for (int l = 0; l < LAYERS; l++) add(d, l, c.c[l] * (1.f / spp)); direct(p, V(), true, r, 1, [&](V w, int l, V L) { V q = tame(L * (1.f / (4 * PI)), 60) * (1.f / spp); add(w, l, q); }); }
        bool ok = bad < n * 0.22f; o[W - 1] = ok; if (!ok) continue; for (int l = 0; l < LAYERS; l++) { float L0 = std::max(1e-6f, lum(R0[l])); float *q = o + l * 6; q[0] = R0[l].x; q[1] = R0[l].y; q[2] = R0[l].z; for (int a = 0; a < 3; a++) q[3 + a] = lum(R1[l][a]) / L0; } } });
    save("vol" + std::to_string(variant) + ".f32", vol); printf("volume done at %.1f s\n", secs()); fflush(stdout); }
}
