// The modelling kit. Ships are described with lofts, wings, tubes and plates, and tools/forge.js turns them into meshes.
// Forward is +z, up is +y, and everything is in game units (a fighter is about 16 long, a mothership about 500).
const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]), norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};
// Materials, as the hull shader knows them.
const M = { HULL: 0, STRIPE: 1, DARK: 2, ENGINE: 3, LAMP: 4, TRIM: 5, BAY: 6, ROCK: 7 };
const random = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// One slice of a hull: half width and half height at z. c cuts the corners, top and bot narrow those edges, round makes it an oval.
const S = (z, w, h, o = {}) => ({ z, w, h, x: 0, y: 0, c: 0.3, top: 1, bot: 1, ...o });
function outline(s, n) {
  if (s.round) { const p = []; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2, e = s.round === true ? 1 : s.round, c = Math.cos(a), q = Math.sin(a), f = (v) => Math.sign(v) * Math.abs(v) ** e; p.push([s.x + f(c) * s.w * (q > 0 ? 1 + (s.top - 1) * q : 1 + (1 - s.bot) * q), s.y + f(q) * s.h, s.z]); } return p; }
  const { w, h, x, y, z, top, bot } = s, c = Math.min(w, h) * s.c, tw = w * top, bw = w * bot;
  return [[x + w, y - h * 0.08, z], [x + w * (0.4 + 0.6 * top), y + h * 0.35, z], [x + tw, y + h - c, z], [x + Math.max(0, tw - c), y + h, z], [x - Math.max(0, tw - c), y + h, z], [x - tw, y + h - c, z], [x - w * (0.4 + 0.6 * top), y + h * 0.35, z], [x - w, y - h * 0.08, z], [x - bw, y - h + c, z], [x - Math.max(0, bw - c), y - h, z], [x + Math.max(0, bw - c), y - h, z], [x + bw, y - h + c, z]];
}

class Mesh {
  constructor(seed = 1) { this.t = []; this.engines = []; this.guns = []; this.tf = []; this.rnd = random(seed); }
  // Work inside a moved, turned (radians, z then x then y) and scaled frame.
  at(p, r, s, f) {
    const [cx, sx, cy, sy, cz, sz] = [Math.cos(r[0]), Math.sin(r[0]), Math.cos(r[1]), Math.sin(r[1]), Math.cos(r[2]), Math.sin(r[2])];
    this.tf.push((v) => { let [x, y, z] = [v[0] * s, v[1] * s, v[2] * s]; [x, y] = [x * cz - y * sz, x * sz + y * cz]; [y, z] = [y * cx - z * sx, y * sx + z * cx]; [x, z] = [x * cy + z * sy, -x * sy + z * cy]; return [x + p[0], y + p[1], z + p[2]]; });
    f(this); this.tf.pop(); return this;
  }
  // Both sides of the ship.
  both(f) { f(this); const a = this.t.length; this.flip = !this.flip; this.tf.unshift((v) => [-v[0], v[1], v[2]]); f(this); this.tf.shift(); this.flip = !this.flip; return this; }
  place(v) { for (let i = this.tf.length - 1; i >= 0; i--) v = this.tf[i](v); return v; }
  tri(a, b, c, mat = 0) { a = this.place(a); b = this.place(b); c = this.place(c); this.t.push(this.flip ? { a, b: c, c: b, mat } : { a, b, c, mat }); }
  quad(a, b, c, d, mat) { this.tri(a, b, c, mat); this.tri(a, c, d, mat); }
  // Close a shape and make its faces point outwards.
  solid(f) { const from = this.t.length; f(); let v = 0; const l = this.t.slice(from), o = l.length ? l[0].a : [0, 0, 0]; for (const t of l) v += V.dot(V.sub(t.a, o), V.cross(V.sub(t.b, o), V.sub(t.c, o))); if (v < 0) for (const t of l) [t.b, t.c] = [t.c, t.b]; return this; }
  // Skin through a row of slices. mat is a material, or (slice, side) => material.
  loft(secs, mat = 0, { n = 16, caps = true, cap = null } = {}) {
    const m = typeof mat === 'function' ? mat : () => mat, r = secs.map((s) => outline(s, n));
    return this.solid(() => {
      for (let i = 0; i + 1 < r.length; i++) for (let j = 0, k = r[i].length; j < k; j++) this.quad(r[i][j], r[i][(j + 1) % k], r[i + 1][(j + 1) % k], r[i + 1][j], m(i, j));
      if (caps) for (const [q, s, f, i] of [[r[0], secs[0], 1, 0], [r[r.length - 1], secs[secs.length - 1], 0, secs.length - 2]]) { const c = [s.x, s.y, s.z], g = cap ?? m(i, 0); for (let j = 0; j < q.length; j++) if (f) this.tri(c, q[(j + 1) % q.length], q[j], g); else this.tri(c, q[j], q[(j + 1) % q.length], g); }
    });
  }
  box(x, y, z, w, h, d, mat = 0, c = 0.15) { const k = Math.min(w, h, d) * c; return this.loft([S(z - d, w - k, h - k, { x, y, c }), S(z - d + k, w, h, { x, y, c }), S(z + d - k, w, h, { x, y, c }), S(z + d, w - k, h - k, { x, y, c })], mat); }
  // A thin blade between two ends, each { x, y, z, c: length front to back, t: thickness }. Upright blades work too.
  wing(a, b, mat = 0) {
    const m = typeof mat === 'function' ? mat : () => mat, d = V.norm([b.x - a.x, b.y - a.y, 0]), n = [-d[1], d[0], 0];
    const ring = (e) => { const p = (z, u) => [e.x + n[0] * u, e.y + n[1] * u, e.z + z]; return [p(e.c / 2, 0), p(e.c * 0.2, e.t / 2), p(-e.c * 0.35, e.t / 2), p(-e.c / 2, 0), p(-e.c * 0.35, -e.t / 2), p(e.c * 0.2, -e.t / 2)]; };
    const p = ring(a), q = ring(b);
    return this.solid(() => { for (let j = 0; j < 6; j++) this.quad(p[j], p[(j + 1) % 6], q[(j + 1) % 6], q[j], m(j)); for (let j = 1; j < 5; j++) { this.tri(p[0], p[j + 1], p[j], m(j)); this.tri(q[0], q[j], q[j + 1], m(j)); } });
  }
  tube(p, q, r0, r1 = r0, mat = 2, n = 12, caps = true) {
    const d = V.norm(V.sub(q, p)), u = V.norm(V.cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = V.cross(d, u), c = (o, r, i) => { const a = (i + 0.5) / n * Math.PI * 2; return V.add(o, V.add(V.mul(u, Math.cos(a) * r), V.mul(v, Math.sin(a) * r))); };
    return this.solid(() => { for (let i = 0; i < n; i++) { this.quad(c(p, r0, i), c(p, r0, i + 1), c(q, r1, i + 1), c(q, r1, i), mat); if (caps) { this.tri(p, c(p, r0, i + 1), c(p, r0, i), mat); this.tri(q, c(q, r1, i), c(q, r1, i + 1), mat); } } });
  }
  // A square-edged hoop around the z axis. from and to are turns, so that it can be left open.
  hoop(x, y, z, R, r, d, mat = 0, n = 32, from = 0, to = 1) {
    const m = typeof mat === 'function' ? mat : () => mat, open = to - from < 1, k = r * 0.35;
    const ring = (i) => { const a = (from + (to - from) * i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return [[R + r, -d + k], [R + r, d - k], [R + r - k, d], [R - r + k, d], [R - r, d - k], [R - r, -d + k], [R - r + k, -d], [R + r - k, -d]].map(([q, e]) => [x + c * q, y + s * q, z + e]); };
    return this.solid(() => { for (let i = 0; i < n; i++) { const p = ring(i), q = ring(i + 1); for (let j = 0; j < 8; j++) this.quad(p[j], p[(j + 1) % 8], q[(j + 1) % 8], q[j], m(i, j)); } if (open) for (const [i, f] of [[0, 0], [n, 1]]) { const p = ring(i); for (let j = 1; j < 7; j++) if (f) this.tri(p[0], p[j + 1], p[j], m(i, j)); else this.tri(p[0], p[j], p[j + 1], m(i, j)); } });
  }
  // An engine bell at (x, y, z) facing backwards. Its glow and trail start there.
  nozzle(x, y, z, r, len = r * 1.2, n = 14) {
    const c = (R, zz, i) => { const a = i / n * Math.PI * 2; return [x + Math.cos(a) * R, y + Math.sin(a) * R, zz]; };
    for (let i = 0; i < n; i++) { this.quad(c(r * 0.8, z + len, i), c(r * 0.8, z + len, i + 1), c(r, z, i + 1), c(r, z, i), M.DARK); this.quad(c(r, z, i), c(r, z, i + 1), c(r * 0.84, z, i + 1), c(r * 0.84, z, i), M.DARK); this.quad(c(r * 0.84, z, i), c(r * 0.84, z, i + 1), c(r * 0.62, z + len * 0.55, i + 1), c(r * 0.62, z + len * 0.55, i), M.ENGINE); this.tri([x, y, z + len * 0.55], c(r * 0.62, z + len * 0.55, i), c(r * 0.62, z + len * 0.55, i + 1), M.ENGINE); }
    const p = this.place([x, y, z]), s = V.len(V.sub(this.place([x + r, y, z]), p)); this.engines.push([...p, s]); return this;
  }
  // Where a weapon fires from. turret names a separate, turning mesh.
  gun(x, y, z, turret = '', up = 1) { this.guns.push({ p: this.place([x, y, z]), turret, up }); return this; }
  // Scatter small boxes over what has been built so far: raised plates, or machinery.
  scatter(n, { w = [1, 3], d = [1, 4], h = [0.2, 0.6], mat = M.HULL, on = [M.HULL], where = null, c = 0.2 } = {}) {
    const src = this.t.filter((t) => on.includes(t.mat)).map((t) => { const x = V.cross(V.sub(t.b, t.a), V.sub(t.c, t.a)), l = V.len(x); return { t, n: V.mul(x, 1 / (l || 1)), a: l / 2 }; }).filter((t) => t.a > w[0] * d[0] * 0.8);
    const sum = src.reduce((s, t) => s + t.a, 0), R = this.rnd, pick = (r) => r[0] + (r[1] - r[0]) * R() ** 1.7; if (!sum) return this;
    for (let i = 0, tries = 0; i < n && tries < n * 8; tries++) {
      let k = R() * sum, f = src[0]; for (const t of src) { k -= t.a; if (k <= 0) { f = t; break; } }
      let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const p = V.add(f.t.a, V.add(V.mul(V.sub(f.t.b, f.t.a), u), V.mul(V.sub(f.t.c, f.t.a), v))); if (where && !where(p, f.n)) continue;
      const nn = f.n; let az = V.sub([0, 0, 1], V.mul(nn, nn[2])); if (V.len(az) < 0.2) az = V.sub([0, 1, 0], V.mul(nn, nn[1])); az = V.norm(az); const ax = V.cross(az, nn), W = pick(w) / 2, D = pick(d) / 2, H = pick(h), e = Math.min(W, D, H) * c * 2;
      const q = (a, b, hh) => V.add(p, V.add(V.mul(ax, a), V.add(V.mul(az, b), V.mul(nn, hh)))), lo = [q(-W, -D, -H), q(W, -D, -H), q(W, D, -H), q(-W, D, -H)], hi = [q(-W + e, -D + e, H), q(W - e, -D + e, H), q(W - e, D - e, H), q(-W + e, D - e, H)], from = this.t.length, tf = this.tf; this.tf = []; const was = this.flip; this.flip = false;
      this.solid(() => { this.quad(hi[0], hi[1], hi[2], hi[3], mat); for (let j = 0; j < 4; j++) this.quad(lo[j], lo[(j + 1) % 4], hi[(j + 1) % 4], hi[j], mat); });
      // Without a floor the volume test can be fooled, so point the roof along the face.
      const r0 = this.t[from]; if (V.dot(V.cross(V.sub(r0.b, r0.a), V.sub(r0.c, r0.a)), nn) < 0) for (const t of this.t.slice(from)) [t.b, t.c] = [t.c, t.b];
      for (const t of this.t.slice(from)) t.extra = true; this.tf = tf; this.flip = was; i++;
    }
    return this;
  }
}
module.exports = { V, M, S, Mesh, random };
