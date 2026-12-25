// Turns the ship descriptions in art/hulls into meshes with baked shade, in www/js/hulls.js.
// node tools/forge.js            everything
// node tools/forge.js i_lance x_gate   only these, keeping the rest
// Add "quick" for fewer shade rays, for a first look. The work is shared between most of the computer's cores.
const fs = require('fs'), path = require('path'), os = require('os'), { Worker, isMainThread, parentPort, workerData } = require('worker_threads'), { V, Mesh } = require('../art/kit.js');
const argv = isMainThread ? process.argv.slice(2) : workerData.argv, quick = argv.includes('quick'), RAYS = quick ? 12 : 56, SETS = { i: 'ithaca', s: 'suitors', x: 'others' };

// Cut long triangles, so that shade has corners to sit on. An edge is cut by its length alone, so neighbours agree.
function refine(tris, L) {
  const out = [], go = (a, b, c, mat, extra, d) => {
    const e = [[a, b, c], [b, c, a], [c, a, b]].map((q) => [V.len(V.sub(q[0], q[1])), q]).sort((p, q) => q[0] - p[0])[0];
    if (e[0] <= L || d > 9) { if (V.len(V.cross(V.sub(b, a), V.sub(c, a))) > 1e-7) out.push({ a, b, c, mat, extra }); return; }
    const [p, q, r] = e[1], m = V.mul(V.add(p, q), 0.5); go(p, m, r, mat, extra, d + 1); go(m, q, r, mat, extra, d + 1);
  }; for (const t of tris) go(t.a, t.b, t.c, t.mat, t.extra, 0); return out;
}
// A tree of boxes, to find what a ray meets. Everything is in flat arrays, because this is where the time goes.
function tree(tris) {
  const n = tris.length, C = new Float64Array(n * 3), order = Array.from({ length: n }, (_, i) => i); tris.forEach((t, i) => { for (let k = 0; k < 3; k++) C[i * 3 + k] = t.a[k] + t.b[k] + t.c[k]; });
  const box = [], kid = [], T = new Float64Array(n * 9); // kid: the second child, or -1 - first face for a leaf, then how many faces
  const make = (l) => {
    const me = kid.length / 2, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; kid.push(0, 0); for (const i of l) for (const p of [tris[i].a, tris[i].b, tris[i].c]) for (let k = 0; k < 3; k++) { if (p[k] < lo[k]) lo[k] = p[k]; if (p[k] > hi[k]) hi[k] = p[k]; } box.push(...lo, ...hi);
    if (l.length <= 4) { kid[me * 2] = -1 - at; kid[me * 2 + 1] = l.length; for (const i of l) { const { a, b, c } = tris[i]; for (let k = 0; k < 3; k++) { T[at * 9 + k] = a[k]; T[at * 9 + 3 + k] = b[k] - a[k]; T[at * 9 + 6 + k] = c[k] - a[k]; } at++; } return; }
    const d = V.sub(hi, lo), k = d[0] > d[1] ? (d[0] > d[2] ? 0 : 2) : d[1] > d[2] ? 1 : 2; l.sort((p, q) => C[p * 3 + k] - C[q * 3 + k]); const h = l.length >> 1; make(l.slice(0, h)); kid[me * 2] = kid.length / 2; make(l.slice(h));
  }; let at = 0; make(order);
  const B = new Float64Array(box), N = new Int32Array(kid), stack = new Int32Array(128);
  return (o, d, far) => {
    const ox = o[0], oy = o[1], oz = o[2], dx = d[0] || 1e-9, dy = d[1] || 1e-9, dz = d[2] || 1e-9, ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let best = far, sp = 1; stack[0] = 0;
    while (sp) {
      const m = stack[--sp], b = m * 6, x0 = (B[b] - ox) * ix, x1 = (B[b + 3] - ox) * ix, y0 = (B[b + 1] - oy) * iy, y1 = (B[b + 4] - oy) * iy, z0 = (B[b + 2] - oz) * iz, z1 = (B[b + 5] - oz) * iz;
      if (Math.max(0, Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)) > Math.min(best, Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1))) continue;
      const q = N[m * 2]; if (q >= 0) { stack[sp++] = q; stack[sp++] = m + 1; continue; }
      for (let i = -1 - q, e = i + N[m * 2 + 1]; i < e; i++) {
        const f = i * 9, ax = T[f + 3], ay = T[f + 4], az = T[f + 5], bx = T[f + 6], by = T[f + 7], bz = T[f + 8], px = dy * bz - dz * by, py = dz * bx - dx * bz, pz = dx * by - dy * bx, det = ax * px + ay * py + az * pz; if (det < 1e-9 && det > -1e-9) continue;
        const sx = ox - T[f], sy = oy - T[f + 1], sz = oz - T[f + 2], u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue; const qx = sy * az - sz * ay, qy = sz * ax - sx * az, qz = sx * ay - sy * ax, v = (dx * qx + dy * qy + dz * qz) / det; if (v < 0 || u + v > 1) continue; const w = (bx * qx + by * qy + bz * qz) / det; if (w > 1e-4 && w < best) best = w;
      }
    }
    return best;
  };
}
function forge(name, build, seed) {
  const m = new Mesh(seed); build(m); let far = 0; for (const t of m.t) for (const p of [t.a, t.b, t.c]) far = Math.max(far, Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2]));
  const isRock = /^x_(rock|pebble)/.test(name), tris = isRock ? m.t : refine(m.t, far / (far > 60 ? 7 : far > 20 ? 3.2 : 2.2)), key = (p) => p.map((v) => Math.round(v / far * 20000)).join();
  // Normals: faces that meet at less than 38 degrees share a smooth edge.
  const at = new Map(); for (const t of tris) { const x = V.cross(V.sub(t.b, t.a), V.sub(t.c, t.a)); t.x = x; t.n = V.norm(x); for (const p of [t.a, t.b, t.c]) { const k = key(p); if (!at.has(k)) at.set(k, []); at.get(k).push(t); } }
  const verts = [], idx = [], seen = new Map(), soft = isRock || name === 'x_cyclops' ? 0.4 : 0.79;
  for (const t of tris) for (const p of [t.a, t.b, t.c]) { let n = [0, 0, 0]; for (const q of at.get(key(p))) if (V.dot(q.n, t.n) > soft && q.mat === t.mat) n = V.add(n, q.x); n = V.norm(n); const k = key(p) + '|' + n.map((v) => Math.round(v * 60)).join() + '|' + t.mat + !!t.extra; if (!seen.has(k)) { seen.set(k, verts.length); verts.push({ p, n, mat: t.mat, extra: t.extra }); } idx.push(seen.get(k)); }
  // Shade: how much of the sky each corner sees.
  // Small plates don't darken the hull under them: its corners are too far apart to show that well.
  const full = tree(tris), bare = tree(tris.filter((t) => !t.extra)), reach = far * 0.55, gold = Math.PI * (3 - 5 ** 0.5);
  for (const v of verts) { const u = V.norm(V.cross(v.n, Math.abs(v.n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), w = V.cross(v.n, u), o = V.add(v.p, V.mul(v.n, far * 0.0015)); let s = 0; for (let i = 0; i < RAYS; i++) { const r = Math.sqrt((i + 0.5) / RAYS) * 0.985, a = i * gold, d = V.add(V.add(V.mul(u, Math.cos(a) * r), V.mul(w, Math.sin(a) * r)), V.mul(v.n, Math.sqrt(1 - r * r))), h = (v.extra ? full : bare)(o, d, reach); s += h >= reach ? 1 : (h / reach) ** 0.7 * 0.8; } v.ao = s / RAYS; }
  const buf = Buffer.alloc(verts.length * 12), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  verts.forEach((v, i) => { for (let k = 0; k < 3; k++) { buf.writeInt16LE(Math.round(v.p[k] / far * 32767), i * 12 + k * 2); buf.writeInt8(Math.round(v.n[k] * 127), i * 12 + 8 + k); lo[k] = Math.min(lo[k], v.p[k]); hi[k] = Math.max(hi[k], v.p[k]); } buf.writeInt16LE(v.mat, i * 12 + 6); buf.writeInt8(Math.round(v.ao * 127), i * 12 + 11); });
  if (verts.length > 65535) throw new Error(name + ' is too detailed: ' + verts.length); const ib = Buffer.alloc(idx.length * 2); idx.forEach((v, i) => ib.writeUInt16LE(v, i * 2)); const r = (v) => Math.round(v * 100) / 100;
  // The biggest engines leave the trails.
  const eng = m.engines.map((e) => e.map(r)).sort((a, b) => b[3] - a[3]);
const say = `${name.padEnd(18)} ${String(idx.length / 3).padStart(6)} faces ${String(verts.length).padStart(6)} corners  size ${V.sub(hi, lo).map((v) => Math.round(v)).join(' x ')}`;
  return { say, far: r(far), n: idx.length, lo: lo.map(r), hi: hi.map(r), eng, guns: m.guns.map((g) => ({ p: g.p.map(r), t: g.turret, up: g.up })), v: buf.toString('base64'), i: ib.toString('base64') };
}

const jobs = []; for (const k in SETS) for (const n in require('../art/hulls/' + SETS[k] + '.js')) jobs.push({ k, n, name: `${k}_${n}`, seed: jobs.length + 1 });
if (!isMainThread) parentPort.on('message', (i) => { const { k, n, name, seed } = jobs[i]; parentPort.postMessage({ i, mesh: forge(name, require('../art/hulls/' + SETS[k] + '.js')[n], seed) }); });
else {
  const file = path.join(__dirname, '../www/js/hulls.js'), only = argv.filter((a) => a !== 'quick'), t = Date.now(), all = {};
  for (const a of only) if (!jobs.some((q) => q.name === a)) throw new Error('No model called ' + a);
  if (only.length && fs.existsSync(file)) { delete globalThis.K; require(file); Object.assign(all, globalThis.K.HULLS); }
  const todo = jobs.map((q, i) => i).filter((i) => !only.length || only.includes(jobs[i].name)); let left = todo.length;
  const done = () => {
    fs.writeFileSync(file, '// Made by tools/forge.js from art/hulls.\n(globalThis.K = globalThis.K || {}).HULLS = {\n' + jobs.filter((q) => all[q.name]).map((q) => `${q.name}:${JSON.stringify(all[q.name])}`).join(',\n') + '\n};\n');
    console.log(((Date.now() - t) / 1000).toFixed(1) + ' s,', (fs.statSync(file).size / 1e6).toFixed(1) + ' MB');
  };
  for (let c = Math.min(todo.length, Math.max(1, os.cpus().length - 2)); c > 0; c--) {
    const w = new Worker(__filename, { workerData: { argv } }), next = () => { if (todo.length) w.postMessage(todo.shift()); else w.terminate(); };
    w.on('message', ({ i, mesh }) => { console.log(mesh.say); delete mesh.say; all[jobs[i].name] = mesh; if (!--left) done(); next(); }); w.on('error', (e) => { throw e; }); next();
  }
}
