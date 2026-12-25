// Turrets, rocks and the things found on the way home.
const { V, M, S, random } = require('../kit.js'), { HULL, STRIPE, DARK, LAMP, TRIM, BAY, ROCK } = M;
exports.turret_light = (m) => { m.tube([0, -0.4, 0], [0, 0.6, 0], 1.5, 1.4, DARK, 10); m.loft([S(-1.3, 0.9, 0.5, { y: 1.1 }), S(-0.4, 1.2, 0.8, { y: 1.2 }), S(1.3, 0.8, 0.5, { y: 1.1 })], HULL); m.both(() => m.tube([0.5, 1.2, 0.8], [0.5, 1.2, 4], 0.2, 0.16, DARK, 6)); };
exports.turret_heavy = (m) => { m.tube([0, -0.6, 0], [0, 0.8, 0], 5, 4.8, DARK, 16); m.loft([S(-5, 3, 1.4, { y: 2.2 }), S(-3, 4.2, 2.2, { y: 2.4 }), S(1.5, 4, 2, { y: 2.3 }), S(4.6, 2.4, 1.1, { y: 2 })], (i) => (i === 1 ? HULL : TRIM)); m.both(() => { m.tube([1.7, 2.3, 3], [1.7, 2.3, 9], 0.9, 0.8, DARK, 8); m.tube([1.7, 2.3, 9], [1.7, 2.3, 16], 0.6, 0.5, DARK, 8); m.tube([1.7, 2.3, 15], [1.7, 2.3, 17], 0.8, 0.8, DARK, 8); }); m.box(0, 4.6, -1.6, 1.2, 0.5, 1.4, DARK); };

// A rock, from a ball of triangles pushed about by noise and cut by a few flat faces.
function rock(m, n, seed, flat, long) {
  const R = random(seed * 977), t = (1 + 5 ** 0.5) / 2, v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(V.norm);
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]].map((q) => q.map((i) => v[i]));
  for (let i = 0; i < n; i++) f = f.flatMap(([a, b, c]) => { const [x, y, z] = [[a, b], [b, c], [c, a]].map(([p, q]) => V.norm(V.add(p, q))); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; });
  const cuts = Array.from({ length: flat }, () => ({ n: V.norm([R() - 0.5, R() - 0.5, R() - 0.5]), d: 0.62 + R() * 0.3 })), pits = Array.from({ length: 9 }, () => ({ p: V.norm([R() - 0.5, R() - 0.5, R() - 0.5]), r: 0.16 + R() * 0.3 }));
  const h = (x, y, z) => { let s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19.3) * 43758.5453; return s - Math.floor(s); }, sm = (q) => q * q * (3 - 2 * q);
  const ns = (x, y, z) => { const [i, j, k] = [x, y, z].map(Math.floor), [a, b, c] = [sm(x - i), sm(y - j), sm(z - k)], L = (p, q, s) => p + (q - p) * s; return L(L(L(h(i, j, k), h(i + 1, j, k), a), L(h(i, j + 1, k), h(i + 1, j + 1, k), a), b), L(L(h(i, j, k + 1), h(i + 1, j, k + 1), a), L(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), a), b), c); };
  const push = (p) => { let r = 0.72 + ns(p[0] * 1.6 + 5, p[1] * 1.6 + 5, p[2] * 1.6 + 5) * 0.5 + ns(p[0] * 4 + 9, p[1] * 4 + 9, p[2] * 4 + 9) * 0.16 + ns(p[0] * 10 + 20, p[1] * 10 + 20, p[2] * 10 + 20) * 0.05; for (const c of cuts) { const d = V.dot(p, c.n) * r; if (d > c.d * 0.95) r *= c.d * 0.95 / d; } for (const c of pits) { const d = V.len(V.sub(p, c.p)) / c.r; if (d < 1.25) r += d < 1 ? -0.07 * (1 - d * d) * (c.r / 0.3) : 0.012 * (1.25 - d) * 4; } return [p[0] * r * long[0] * 10, p[1] * r * long[1] * 10, p[2] * r * long[2] * 10]; };
  for (const [a, b, c] of f) m.tri(push(a), push(b), push(c), ROCK);
}
exports.rock1 = (m) => rock(m, 4, 1, 4, [1, 0.8, 1.15]);
exports.rock2 = (m) => rock(m, 4, 2, 7, [1.3, 0.75, 0.8]);
exports.rock3 = (m) => rock(m, 4, 3, 3, [0.85, 1.1, 0.95]);
// Small ones for the rubble of a belt.
exports.pebble1 = (m) => rock(m, 2, 5, 5, [1.1, 0.8, 0.9]);
exports.pebble2 = (m) => rock(m, 2, 6, 4, [0.8, 0.7, 1.3]);
// The same rocks with fewer faces, for far away.
exports.rock1_lo = (m) => rock(m, 2, 1, 4, [1, 0.8, 1.15]);
exports.rock2_lo = (m) => rock(m, 2, 2, 7, [1.3, 0.75, 0.8]);
exports.rock3_lo = (m) => rock(m, 2, 3, 3, [0.85, 1.1, 0.95]);
exports.chunk = (m) => { m.loft([S(-1.2, 0.5, 0.2), S(-0.2, 1, 0.35), S(0.8, 0.7, 0.15, { x: 0.3 })], HULL); m.box(0.2, 0.3, 0, 0.3, 0.3, 0.7, DARK); };

// The jump gate at the edge of a system.
exports.gate = (m) => {
  m.hoop(0, 0, 0, 150, 13, 18, (i, j) => (i % 12 < 1 ? STRIPE : HULL), 72, 0.03, 0.47); m.hoop(0, 0, 0, 150, 13, 18, (i) => (i % 12 < 1 ? STRIPE : HULL), 72, 0.53, 0.97); m.hoop(0, 0, 0, 134, 2, 6, BAY, 72);
  for (let i = 0; i < 6; i++) m.at([0, 0, 0], [0, 0, i * Math.PI / 3 + Math.PI / 6], 1, () => { m.loft([S(-60, 5, 5, { x: 168 }), S(-44, 11, 10, { x: 168 }), S(28, 11, 10, { x: 168 }), S(70, 3, 3, { x: 158 })], (k) => (k === 1 ? HULL : TRIM)); m.box(178, 0, -10, 3, 5, 12, LAMP); });
  m.scatter(260, { w: [4, 14], d: [5, 18], h: [0.6, 2] }); m.scatter(200, { w: [2, 5], d: [2, 7], h: [1, 3], mat: DARK });
};
// A supply station: drums on a stalk.
exports.depot = (m) => {
  m.at([0, 0, 0], [Math.PI / 2, 0, 0], 1, () => { m.loft([S(-120, 6, 6), S(-100, 16, 16), S(-60, 16, 16), S(-50, 9, 9), S(60, 9, 9), S(70, 20, 20), S(96, 20, 20), S(130, 3, 3)], (i) => (i === 1 ? TRIM : i === 5 ? STRIPE : HULL)); for (const z of [-28, 24]) { m.hoop(0, 0, z, 64, 9, 11, (i) => (i % 10 < 1 ? STRIPE : HULL), 50); for (let i = 0; i < 4; i++) m.at([0, 0, z], [0, 0, i * Math.PI / 2], 1, () => m.box(32, 0, 0, 26, 3.4, 5, DARK)); } });
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; m.tube([Math.cos(a) * 34, -20, Math.sin(a) * 34], [Math.cos(a) * 34, 22, Math.sin(a) * 34], 11, 11, i % 2 ? HULL : TRIM, 16); } m.gun(0, 118, 0, 'heavy'); m.gun(0, -132, 0, 'heavy', -1); for (let i = 0; i < 4; i++) m.gun(Math.cos(i * 1.57) * 64, 40, Math.sin(i * 1.57) * 64, 'light'); m.box(0, 84, 20.6, 8, 5, 1, LAMP, 0.2);
  m.scatter(170, { w: [3, 9], d: [3, 12], h: [0.6, 2] }); m.scatter(150, { w: [1.6, 4], d: [2, 6], h: [1, 3], mat: DARK });
};
// The Siren beacon: a shell of ribs around a singing light.
exports.siren = (m) => { for (let i = 0; i < 8; i++) m.at([0, 0, 0], [0, i * Math.PI / 4, 0], 1, () => { m.wing({ x: 10, y: -58, z: 0, c: 8, t: 3 }, { x: 34, y: -24, z: 0, c: 14, t: 5 }, STRIPE); m.wing({ x: 34, y: -24, z: 0, c: 14, t: 5 }, { x: 36, y: 22, z: 0, c: 14, t: 5 }, HULL); m.wing({ x: 36, y: 22, z: 0, c: 14, t: 5 }, { x: 14, y: 66, z: 0, c: 4, t: 1.6 }, STRIPE); }); m.at([0, 0, 0], [Math.PI / 2, 0, 0], 1, () => m.loft([S(-26, 2, 2, { round: true }), S(-16, 12, 12, { round: true }), S(0, 17, 17, { round: true }), S(16, 12, 12, { round: true }), S(26, 2, 2, { round: true })], BAY, { n: 18 })); m.tube([0, -90, 0], [0, -40, 0], 4, 12, DARK, 12); m.gun(0, 0, 0); };
// The Cyclops: a hollowed moonlet with one eye.
exports.cyclops = (m) => {
  rock(m, 4, 7, 5, [15, 13.5, 11]); m.hoop(0, 10, 118, 62, 13, 26, (i) => (i % 8 < 1 ? STRIPE : HULL), 48); m.hoop(0, 10, 136, 42, 7, 14, TRIM, 40); m.tube([0, 10, 90], [0, 10, 128], 38, 34, BAY, 30); m.tube([0, 10, 126], [0, 10, 134], 14, 10, LAMP, 20); m.gun(0, 10, 150);
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.4, y = -60 + i * 15; m.at([Math.cos(a) * 118, y, Math.sin(a) * 100], [0, -a + Math.PI / 2, 0], 1, () => { m.box(0, 0, 14, 15, 11, 22, HULL); m.box(0, 5, 37, 9, 3, 1, LAMP, 0.2); m.tube([5, 10, 18], [5, 44, 14], 1.6, 0.6, DARK, 6); }); }
  m.scatter(150, { w: [4, 12], d: [4, 14], h: [0.8, 2.4], on: [HULL, TRIM] }); m.scatter(130, { w: [2, 5], d: [2, 7], h: [1, 4], mat: DARK, on: [HULL, TRIM] });
};
// Scylla: six necks from one body.
exports.scylla = (m) => {
  m.loft([S(-70, 14, 14, { round: true }), S(-44, 40, 40, { round: true }), S(0, 52, 52, { round: true }), S(40, 36, 36, { round: true }), S(60, 12, 12, { round: true })], (i) => (i === 1 ? TRIM : HULL), { n: 18 }); m.tube([0, 0, 58], [0, 0, 66], 10, 6, LAMP, 16);
  for (let i = 0; i < 6; i++) m.at([0, 0, 0], [0, 0, i * Math.PI / 3], 1, () => { horn2(m, [[44, 0, -20, 40, 20], [84, 0, -30, 30, 15], [118, 0, -6, 24, 12], [128, 0, 40, 16, 8], [110, 0, 84, 6, 2.4]]); m.box(122, 0, 30, 8, 8, 14, STRIPE); m.tube([116, 0, 44], [110, 0, 92], 5, 2, BAY, 10); m.gun(109, 0, 96); });
  m.scatter(160, { w: [4, 12], d: [5, 16], h: [0.6, 2] }); m.scatter(120, { w: [2, 5], d: [2, 7], h: [1, 3], mat: DARK });
};
const horn2 = (m, pts) => { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]].map(([x, y, z, c, t]) => ({ x, y, z, c, t })); m.wing(a, b, (j) => (j === 0 || j === 5 ? STRIPE : HULL)); } };
