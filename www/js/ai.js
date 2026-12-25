// The computer's admiral. It sees what its ships see, and gives the same orders a player can.
(function (K) {
  const T = K.TYPES, near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  // What each ship is good against, by class: strike craft, corvettes, frigates, capital ships.
  const GOOD = { interceptor: [1.5, 0.6, 0.15, 0.1], corvette: [1.3, 1, 0.4, 0.2], warden: [0.3, 0.5, 0.6, 0.6], bomber: [0, 0.2, 1, 1.5], assault: [1.2, 1.3, 0.8, 0.5], lance: [0, 0.2, 1.2, 1.5], tender: [0.3, 0.3, 0.3, 0.3], destroyer: [0.3, 0.8, 1.4, 1.2], carrier: [0.5, 0.4, 0.2, 0.2], battlecruiser: [0.4, 0.6, 1.6, 1.8] };
  K.AI = class {
    constructor(sim, side, level) { this.sim = sim; this.side = side; this.l = typeof level === 'string' ? K.LEVELS[level] : level; this.t = 1; this.state = 'gather'; this.push = this.l.push; this.rnd = K.random(sim.seed * 31 + side * 7 + 5); sim.sides[side].income = this.l.ore; this.wait = this.l.wait; }
    update() { this.t -= K.DT; if (this.t > 0 || this.sim.winner !== null) return; this.t = this.l.think * (0.8 + this.rnd() * 0.4); const hub = this.sim.hub(this.side); if (hub) this.trade(hub); this.war(hub); }
    // Spending: harvesters, then upgrades, then whatever answers the enemy fleet best.
    trade(hub) {
      const s = this.sim, p = s.sides[this.side], me = s.ships.filter((q) => q.side === this.side), miners = me.filter((q) => q.type === 'harvester').length + p.queue.filter((q) => q.type === 'harvester').length, ask = (type) => s.cmd(this.side, { c: 'build', type }); this.miners = miners;
      if (p.queue.length < 2 && miners < Math.min(this.l.miners, 3 + s.time / 35) && s.rocks.length) { ask('harvester'); return; }
      const old = this.l.veteran ? 1e4 : 0, danger = this.near && this.near.length > 2, want = ['yard', s.time + old > 200 / this.l.tech && 'slip', s.time + old > 150 && 'hold', s.time + old > 240 && 'guns', s.time + old > 280 && 'plate', s.time + old > 360 && 'shield', s.time + old > 420 && 'drive'].filter(Boolean).filter((id) => p.up[id] < K.TECH[id].max && !p.lab.length && !s.whyTech(this.side, id).startsWith('Needs')), next = want.sort((a, b) => p.up[a] - p.up[b])[0];
      if (next && !danger && s.time > 70 / this.l.tech) { const cost = K.TECH[next].cost[p.up[next]]; if (p.ore >= cost) { s.cmd(this.side, { c: 'tech', id: next }); return; } if ((next === 'yard' || next === 'slip') && this.rnd() < 0.55 * this.l.tech && me.length > 8) return; } // save up
      if (p.queue.length >= 3) return; const foe = [0.6, 0.5, 0.5, 0.8]; for (const q of s.ships) if (q.side !== this.side && q.seen >> this.side & 1) foe[q.d.cls] += q.d.crew / q.d.wing; else if (q.side !== this.side && !q.d.hub) foe[q.d.cls] += q.d.crew / q.d.wing * 0.4;
      let best = null, bv = 0; for (const type in GOOD) { const d = T[type]; if (d.need && !p.up[d.need]) continue; const have = s.count(this.side, type) + p.queue.filter((q) => q.type === type).length; let v = GOOD[type].reduce((n, g, i) => n + g * foe[i], 0) / (1 + have * d.crew / 9) * (0.6 + this.rnd() * 0.8) * (d.cls === 3 ? 1.5 : 1); if (type === 'tender') v = have < me.filter((q) => q.d.cls > 1).length / 6 ? 2.5 : 0; if (type === 'carrier') v = have ? 0 : v * 0.6; if (type === 'warden' && have > 1) v = 0; if (v > bv) { bv = v; best = type; } }
      if (best) { const w = s.why(this.side, best); if (!w) ask(best); else if (w === 'Not enough command points' && !this.full) { this.full = true; this.push = Math.min(this.push, 60); } }
    }
    war(hub) {
      const s = this.sim, all = s.ships.filter((q) => q.side === this.side && !q.d.hub && !q.d.still && !q.d.hold && !q.in && !q.warp), home = hub || all[0], foes = s.ships.filter((q) => q.side !== this.side && q.seen >> this.side & 1 && !q.warp && !q.in); if (!home || !all.length) return; const crew = (l) => l.reduce((n, q) => n + q.d.crew / q.d.wing, 0), ids = (l) => l.map((q) => q.id), size = crew(all);
      // Hurt wings go home to be patched up.
      const weak = all.filter((q) => q.d.cls < 2 && q.hp[2] < q.max[2] * 0.45 && (!q.o || q.o.k !== 'dock')); if (weak.length && hub) s.cmd(this.side, { c: 'dock', ids: ids(weak) });
      const army = all.filter((q) => !(q.o && q.o.k === 'dock')); this.near = hub ? foes.filter((f) => near(f, hub) < 1700 || s.ships.some((q) => q.side === this.side && q.d.hold && near(q, f) < 700)) : [];
      for (const q of army) if (q.d.act && q.wait <= 0 && q.o && (q.o.k === 'attack' || q.prey)) { const t = s.get(q.o.k === 'attack' ? q.o.id : q.prey); if (t && (q.d.act === 'siege' ? near(q, t) < q.d.reach : near(q, t) > 500) && this.rnd() < 0.4) s.cmd(this.side, { c: 'act', ids: [q.id] }); }
      if (this.near.length && this.state !== 'home') { const threat = crew(this.near.filter((f) => f.d.w.length)); if (this.state === 'gather' || threat > size * 0.4) { const f = this.near.sort((a, b) => near(a, home) - near(b, home))[0], free = army.filter((q) => !q.o || q.o.auto || (q.o.k === 'amove' && Math.hypot(q.o.x - f.x, q.o.z - f.z) > 900)); if (free.length) s.cmd(this.side, { c: 'amove', ids: ids(free), x: f.x, y: f.y, z: f.z, together: false }); if (this.state === 'attack') this.state = 'gather'; return; } }
      if (this.state === 'gather') {
        if (s.time > this.wait && size >= Math.min(this.push, s.sides[this.side].cap * 0.72)) { this.state = 'attack'; this.sent = size; const t = this.aim(home); if (t) s.cmd(this.side, { c: 'amove', ids: ids(army), x: t.x, y: t.y, z: t.z }); return; }
        const other = s.hub(1 - this.side), f = other ? Math.atan2(other.x - home.x, other.z - home.z) : 0, at = { x: home.x + Math.sin(f) * 620, y: home.y, z: home.z + Math.cos(f) * 620 }, idle = army.filter((q) => (!q.o || (q.o.k === 'amove' && !this.near.length && near(q, at) > 2500)) && near(q, at) > 460); if (idle.length) s.cmd(this.side, { c: 'move', ids: ids(idle), ...at, together: false });
      } else if (this.state === 'attack') {
        if (size < this.sent * 0.36 && hub) { this.state = 'home'; this.push = Math.min(66, this.push + 6); this.wait = s.time + 50; s.cmd(this.side, { c: 'move', ids: ids(army), x: home.x, y: home.y, z: home.z, together: false }); return; }
        const idle = army.filter((q) => !q.o && near(q, home) > 900), fresh = army.filter((q) => (!q.o || q.o.auto) && near(q, home) <= 900), t = this.aim(idle[0] || army[0]); if (t && idle.length) s.cmd(this.side, { c: 'amove', ids: ids(idle), x: t.x, y: t.y, z: t.z }); if (t && crew(fresh) > 9) s.cmd(this.side, { c: 'amove', ids: ids(fresh), x: t.x, y: t.y, z: t.z });
        for (const type of ['bomber', 'lance']) { const l = army.filter((q) => q.type === type && (!q.o || q.o.k !== 'attack')), big = foes.filter((f) => f.d.cls > 1).sort((a, b) => (b.d.cls - a.d.cls) || (near(a, l[0] || home) - near(b, l[0] || home)))[0]; if (l.length && big && near(big, l[0]) < 1400) s.cmd(this.side, { c: 'attack', ids: ids(l), id: big.id }); }
      } else if (army.filter((q) => near(q, home) < 900).length > army.length * 0.6 || s.time > this.wait) this.state = 'gather';
    }
    // Harvesters are the soft spot; otherwise the mothership.
    aim(from) { const s = this.sim, l = s.ships.filter((q) => q.side !== this.side && !q.in && !q.warp), miners = l.filter((q) => q.d.hold); if (miners.length && this.rnd() < 0.35) return miners.sort((a, b) => near(a, from) - near(b, from))[0]; return s.hub(1 - this.side) || l.sort((a, b) => near(a, from) - near(b, from))[0]; }
  };
})(globalThis.K);
