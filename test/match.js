// The computer plays itself. node test/match.js [matches each] [map] [level]: every map runs at the same time, one per core.
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads'), os = require('os');
const START = [{ type: 'mothership' }, { type: 'harvester' }, { type: 'harvester' }, { type: 'harvester' }, { type: 'interceptor' }];
function play({ map, seed, level, flip }) {
  const K = require('./load.js'), f = flip ? ['suitors', 'ithaca'] : ['ithaca', 'suitors'], s = new K.Sim({ map, seed, sides: f.map((faction) => ({ faction, ore: 1000, fleet: START })) }), ai = [0, 1].map((i) => new K.AI(s, i, level)), t = Date.now(); let most = 0, worst = 0;
  while (s.winner === null && s.time < 2400) { const a = process.hrtime.bigint(); s.step(); worst = Math.max(worst, Number(process.hrtime.bigint() - a) / 1e6); for (const q of s.ships) if (!Number.isFinite(q.x + q.y + q.z + q.q[0] + q.hp[0])) throw new Error(`${q.type} is nowhere at ${s.time}`); for (const a of ai) a.update(); s.events.length = 0; most = Math.max(most, s.ships.length); }
  const made = {}; for (const q of s.ships) made[q.type] = (made[q.type] || 0) + 1 / q.d.wing; return { map, seed, win: s.winner === null ? 'nobody' : f[s.winner], min: (s.time / 60).toFixed(1), ships: most, ore: s.sides.map((p) => Math.round(p.stats.ore)).join('/'), lost: s.sides.map((p) => p.stats.lost).join('/'), step: ((Date.now() - t) / s.tick).toFixed(2) + ' ms, worst ' + worst.toFixed(1), left: Object.entries(made).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ') };
}
if (!isMainThread) parentPort.on('message', (j) => parentPort.postMessage(play(j)));
else {
  const [n = 2, map, level = 'fair'] = process.argv.slice(2), maps = map && map !== 'all' ? [map] : ['ember', 'harbour', 'ring', 'deep'], jobs = []; for (let i = 0; i < +n; i++) for (const m of maps) jobs.push({ map: m, seed: i + 1, level, flip: i % 2 }); const all = []; let left = jobs.length;
  for (let c = Math.min(jobs.length, Math.max(1, os.cpus().length - 2)); c > 0; c--) { const w = new Worker(__filename), next = () => { if (jobs.length) w.postMessage(jobs.shift()); else w.terminate(); }; w.on('message', (r) => { all.push(r); console.log(`${r.map} #${r.seed}: ${r.win} in ${r.min} min, up to ${r.ships} ships, ore ${r.ore}, lost ${r.lost}, ${r.step}; left: ${r.left}`); if (!--left) { const w = {}; for (const q of all) w[q.win] = (w[q.win] || 0) + 1; console.log('wins:', JSON.stringify(w), 'average', (all.reduce((a, q) => a + +q.min, 0) / all.length).toFixed(1), 'min'); } next(); }); w.on('error', (e) => { throw e; }); next(); }
}
