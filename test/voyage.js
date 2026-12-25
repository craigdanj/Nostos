// A simple pilot flies the whole way home, taking every lane. node test/voyage.js [levels, such as calm,fair]
// Each stop is flown at most twice at each level, by the first fleets to get there, and the stops are shared between cores.
const { Worker, isMainThread, parentPort } = require('worker_threads'), os = require('os'), K = require('./load.js'), LIMIT = 1200;
function fly({ save, level, seed }) {
  const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    const s = K.Mission.start(save, level, seed), m = s.script, ai = new K.AI(s, 0, { ore: 1, wait: 1e9, push: 1e9, miners: 7, think: 1, tech: 1.3, veteran: true }), id = save.at; let go = false;
    const mass = (size) => { const T = s.sides[0].cap * Math.max(0.36, 0.68 - s.time / 2200); // in time it goes with what it has
      if (size > T) go = true; if (size < T * 0.45) { if (go) { const h = s.hub(0); s.cmd(0, { c: 'move', ids: s.ships.filter((q) => q.side === 0 && !q.d.hub && !q.d.hold).map((q) => q.id), x: h.x + 300, y: h.y, z: h.z }); } go = false; } return go; };
    while (s.winner === null && s.time < LIMIT) {
      s.step(); if (s.tick % 20 === 0 && !m.leaving) { ai.t = 0; const hub = s.hub(0); if (!hub) continue; if (id === 'cyclops' && s.count(0, 'bomber') < 25) { if (s.sides[0].queue.length < 2) s.cmd(0, { c: 'build', type: 'bomber' }); } else ai.trade(hub); const all = s.ships.filter((q) => q.side === 0 && !q.in && !q.warp && !q.d.hub && !q.d.hold && (q.d.w.length || q.d.mend)), ids = all.map((q) => q.id), g = m.goals.find((q) => !q.done), foes = s.ships.filter((q) => q.side === 1 && q.seen & 1), threat = foes.filter((f) => near(f, hub) < 1500), size = all.reduce((n, q) => n + q.d.crew / q.d.wing, 0);
        const idle = all.filter((q) => !q.o || q.o.auto).map((q) => q.id); if (threat.length) { if (idle.length) s.cmd(0, { c: 'amove', ids: idle, x: threat[0].x, y: threat[0].y, z: threat[0].z, together: false }); }
        else if (g && g.k === 'claim' && m.relics[0]) s.cmd(0, { c: 'amove', ids: idle, ...at(m.relics.sort((a, b) => near(a, hub) - near(b, hub))[0]) }); else if (g && (g.k === 'kill') && mass(size, s)) { const t = m.marks.map((i) => s.get(i)).filter((q) => q && q.side === 1)[0]; if (t && idle.length) s.cmd(0, { c: 'attack', ids: idle, id: t.id }); } else if (g && g.k === 'hall' && mass(size, s) && s.hub(1)) s.cmd(0, { c: 'amove', ids: idle, ...at(s.hub(1)) });
        if (g && g.k === 'reach' && (size > 40 || s.time > 200) && !hub.o) s.cmd(0, { c: 'move', ids: [hub.id], ...at(m.gate) }); if (m.ready && s.time > m.readyAt + 45) m.jump(); }
      s.events.length = 0;
    }
  const own = s.sides[0].stats; return { ok: s.winner === 0, text: `${s.winner === 0 ? 'ok  ' : s.how === 'hub' ? 'LOST' : 'slow'} ${(s.time / 60).toFixed(1).padStart(4)} min, crew ${String(s.crew(0)).padStart(3)} of ${s.sides[0].cap}, ore ${String(Math.round(s.sides[0].ore)).padStart(5)}, lost ${own.lost}, destroyed ${s.sides[1].stats.lost}`, save: m.after() };
}
const at = (o) => ({ x: o.x, y: o.y, z: o.z });
if (!isMainThread) parentPort.on('message', (j) => parentPort.postMessage({ j, r: fly(j) }));
else {
  const levels = (process.argv[2] || 'calm,fair,rough').split(','), jobs = [], out = {}, seen = {}, idle = []; let busy = 0; const t = Date.now();
  const add = (level, id, save, seed) => { const k = level + id; if ((seen[k] = (seen[k] || 0) + 1) > 2) return; jobs.push({ level, seed, save: { ...save, at: id } }); };
  for (const l of levels) for (const seed of [1, 50]) add(l, 'ilion', K.FIRST, seed);
  const next = () => { while (jobs.length && idle.length) { busy++; idle.pop().postMessage(jobs.shift()); } if (!busy) { for (const w of idle) w.terminate(); for (const l of levels) { console.log('== ' + l); for (const id in K.PLACES) for (const r of out[l + id] || []) console.log(`${id.padEnd(10)} ${r}`); } console.log(((Date.now() - t) / 1000).toFixed(1) + ' s'); } };
  // A fleet that failed goes on with what it had on arrival, so that later stops are still tried.
  for (let c = Math.max(1, os.cpus().length - 2); c > 0; c--) { const w = new Worker(__filename); idle.push(w); w.on('message', ({ j, r }) => { busy--; idle.push(w); (out[j.level + j.save.at] = out[j.level + j.save.at] || []).push(r.text); for (const to of K.PLACES[j.save.at].to) add(j.level, to, r.ok ? r.save : { ...j.save, done: [...j.save.done, j.save.at] }, j.seed + 7); next(); }); w.on('error', (e) => { throw e; }); }
  next();
}
