// The battle itself. No drawing or input here: players, computers and missions all act through cmd().
(function (K) {
  const DT = K.DT, T = K.TYPES, Q = K.Q, hyp = Math.hypot, TAU = Math.PI * 2;
  const near = (a, b) => hyp(a.x - b.x, a.y - b.y, a.z - b.z);

  K.Sim = class {
    // sides: [{ faction, ore, up, fleet }], where fleet lists ships to start with. env: things that make a place different.
    constructor({ sides, seed = 1, map = null, sky = 'ember', env = {}, belts = null, start = null }) {
      this.rnd = K.random(seed * 7919 + 13); this.seed = seed; this.map = map ? K.MAPS[map] : null; this.sky = this.map ? this.map.sky : sky; this.env = env;
      this.tick = 0; this.time = 0; this.nextId = 1; this.byId = new Map(); this.ships = []; this.rocks = []; this.flying = []; this.missiles = []; this.beams = []; this.events = []; this.belts = []; this.winner = null; this.how = ''; this.wings = 0; this.solid = [];
      this.sides = sides.map((p, id) => ({ id, ore: 1000, up: {}, queue: [], lab: [], hub: 0, income: 1, cap: K.CREW, stats: { ore: 0, built: 0, lost: 0, killed: 0 }, ...p, f: K.SIDES[p.faction] })); for (const p of this.sides) for (const k in K.TECH) p.up[k] = p.up[k] || 0;
      const m = this.map;
      if (m) { for (const b of m.belts) for (const k of [1, -1]) this.belt([b[0] * k, b[1], b[2] * k], b[3], b[4], b[5]); for (const b of m.mid) this.belt(b, b[3], b[4], b[5]); }
      if (belts) for (const b of belts) this.belt(b, b[3], b[4], b[5]);
      const at = start || (m ? [m.start, [-m.start[0], m.start[1], -m.start[2]]] : [[0, 0, 0]]);
      this.sides.forEach((p, i) => { if (p.fleet && at[i]) this.deploy(i, p.fleet, at[i], [-at[i][0], 0, -at[i][2]]); }); this.look();
    }
    get(id) { return this.byId.get(id); }
    ev(e, o = {}) { o.e = e; this.events.push(o); }
    belt([x, y, z], n, ore, spread) {
      this.belts.push({ x, y, z, spread, n }); const R = this.rnd;
      for (let i = 0; i < n; i++) { let p, tries = 0; const s = 3.6 + R() * R() * 5.6; do { const a = R() * TAU, r = Math.sqrt(R()) * spread; p = { x: x + Math.cos(a) * r, y: y + (R() - 0.5) * spread * 0.5, z: z + Math.sin(a) * r * 0.8 }; } while (tries++ < 20 && this.rocks.some((q) => near(p, q) < q.r + s * 10 + 50)); const amount = Math.round(ore * (0.5 + s / 9.2)); this.addRock({ ...p, r: s * 9.5, scale: s, ore: amount, max: amount, mesh: 1 + (R() * 3 | 0), q: Q.look(R() - 0.5, R() - 0.5, R() - 0.5), kind: 'rock' }); }
    }
    addRock(o) { o.id = this.nextId++; o.side = -1; o.seed = this.rnd(); this.rocks.push(o); this.byId.set(o.id, o); return o; }
    // Put a fleet down round a point. The mothership stands in the middle.
    deploy(side, fleet, at, face, warp = false) {
      const f = Math.atan2(face[0], face[2]), c = Math.cos(f), s = Math.sin(f), out = []; let i = 0, big = 0;
      for (const g of [...fleet].sort((a, b) => T[b.type].sort - T[a.type].sort)) { const d = T[g.type]; let x = 0, y = 0, z = 0; if (d.cls === 3 && !d.hub) { big++; x = (big % 2 ? 1 : -1) * (260 + 230 * (big - 1 >> 1)); z = 60; y = -60; } else if (!d.hub) { const row = i % 3, col = i / 3 | 0; x = (col % 2 ? 1 : -1) * (120 + 130 * (col + 1 >> 1)) * (col ? 1 : 0.4); z = 420 + row * 130; y = (row - 1) * 70; i++; } out.push(...this.spawn(side, g.type, { x: at[0] + x * c + z * s, y: at[1] + y, z: at[2] - x * s + z * c }, { face, hp: g.hp, n: g.n, warp })); }
      return out;
    }
    // One wing or one large ship.
    spawn(side, type, at, { face = [0, 0, 1], hp = 1, n = 0, warp = false, wing = 0 } = {}) {
      const d = T[type], p = this.sides[side], m = p.f.mod, model = K.HULLS[K.modelOf(p.faction, type)], out = []; wing = wing || ++this.wings; const q = Q.look(face[0], face[1] * 0.3, face[2]);
      for (let i = 0; i < (n || d.wing); i++) {
        const o = this.slot(i, d.r), w = Q.rot(q, o[0], o[1], o[2]), s = { id: this.nextId++, kind: 'ship', type, d, side, wing, slot: i, x: at.x + w[0], y: at.y + w[1], z: at.z + w[2], vx: 0, vy: 0, vz: 0, q: q.slice(), sp: 0, r: d.r, max: [d.hp[0] * m.shield, d.hp[1] * m.armour, d.hp[2]], hp: null, o: null, next: [], stance: 'hunt', home: null, scan: this.rnd(), brk: 0, bd: null, spin: this.rnd() < 0.5 ? -1 : 1, ph: this.rnd() * TAU, warp: warp ? 1.8 + this.rnd() * 0.8 : 0, seen: 1 << side, hurt: -99, load: 0, web: 0, act: 0, wait: 0, charm: 0, out: 0, in: 0, seed: this.rnd() };
        s.px = s.x; s.py = s.y; s.pz = s.z; s.pq = s.q; s.guns = d.w.map((k) => { const l = model.guns.filter((g) => g.t === k.at); return { w: k, l: l.length ? l : [{ p: [0, 0, 0], t: '', up: 1 }], i: 0, cd: this.rnd() * k.every, t: 0, split: k.at || k === d.w[0] && d.id === 'scylla' ? (l.length || 1) : 1 }; });
        this.fit(s); s.hp = s.max.map((v, j) => v * (j ? hp : 1)); this.ships.push(s); this.byId.set(s.id, s); out.push(s); if (d.hub) p.hub = s.id;
      }
      return out;
    }
    slot(i, r) { const k = r * 2.4, row = Math.ceil(i / 2); return i ? [(i % 2 ? 1 : -1) * row * k, (i % 2 ? 0.25 : -0.25) * row * k * 0.5, -row * k * 0.8] : [0, 0, 0]; }
    // Upgrades change the most a ship can have, and it gains the difference.
    fit(s) { const u = this.sides[s.side].up, m = this.sides[s.side].f.mod, d = s.d, was = s.max, now = [d.hp[0] * m.shield * (1 + 0.25 * u.shield), d.hp[1] * m.armour * (1 + 0.16 * u.plate), d.hp[2] * (1 + 0.16 * u.plate)]; if (s.hp) for (let i = 0; i < 3; i++) s.hp[i] *= now[i] / was[i]; s.max = now; }
    speed(s) { const p = this.sides[s.side], e = this.env; let v = s.d.speed * p.f.mod.speed * (1 + 0.1 * p.up.drive); if (s.web > 0) v *= s.webK; if (s.act > 0) v *= s.d.act === 'burn' ? 1.75 : 0; if (e.lotus && s.side === 0) v *= 1 - 0.55 * Math.min(1, this.time / e.lotus); return v; }
    crew(side) { const seen = new Set(); let n = 0; for (const s of this.ships) if (s.side === side && !seen.has(s.wing)) { seen.add(s.wing); n += s.d.crew; } for (const q of this.sides[side].queue) n += T[q.type].crew; return n; }
    count(side, type) { const seen = new Set(); for (const s of this.ships) if (s.side === side && s.type === type) seen.add(s.wing); return seen.size; }
    hub(side) { return this.get(this.sides[side].hub); }
    end(winner, how) { if (this.winner !== null) return; this.winner = winner; this.how = how; this.ev('over', { winner }); }

    // ---- what players can ask for ----
    // Why something can't be built, or '' when it can.
    why(side, type) {
      const p = this.sides[side], d = T[type]; if (!this.hub(side)) return 'The mothership is gone'; if (d.need && !p.up[d.need]) return 'Needs the ' + K.TECH[d.need].name.toLowerCase();
      if (d.max && this.count(side, type) + p.queue.filter((q) => q.type === type).length >= d.max) return `No more than ${d.max} of these`; if (this.crew(side) + d.crew > p.cap) return 'Not enough command points'; if (p.ore < d.cost) return 'Not enough ore'; return '';
    }
    whyTech(side, id) { const p = this.sides[side], t = K.TECH[id], n = p.up[id]; if (!this.hub(side)) return 'The mothership is gone'; if (n >= t.max) return 'Done'; if (p.lab.some((q) => q.id === id)) return 'Already being worked on'; if (t.need && !p.up[t.need]) return 'Needs the ' + K.TECH[t.need].name.toLowerCase(); if (p.ore < t.cost[n]) return 'Not enough ore'; return ''; }
    cmd(side, c) {
      const p = this.sides[side]; if (this.winner !== null || !p) return false;
      const own = () => (c.ids || []).map((i) => this.get(i)).filter((s) => s && s.kind === 'ship' && s.side === side && !s.d.still);
      const give = (l, f) => { for (const s of l) { const o = f(s); if (!o) continue; if (c.queue && s.o && !s.o.auto) s.next.push(o); else { s.o = o; s.next = []; } s.home = null; if (s.in) s.in = 0; } return l.length > 0; };
      switch (c.c) {
        case 'move': case 'amove': { const l = own(); if (!l.length) return false; const at = this.form(l, c, c.form || p.form || 'wedge'), slow = l.length > 1 && c.together !== false ? Math.min(...l.map((s) => this.speed(s))) : 0; return give(l, (s) => ({ k: c.c, ...at.get(s.id), slow: slow && s.d.speed > slow ? Math.max(slow, s.d.speed * 0.45) : 0 })); }
        case 'attack': { const t = this.get(c.id); if (!t || t.kind !== 'ship' || t.side === side || !(t.seen >> side & 1)) return false; const l = own().filter((s) => s.d.w.length || s.d.web); return give(l, () => ({ k: 'attack', id: t.id })); }
        case 'guard': { const t = this.get(c.id); if (!t || t.side !== side) return false; const l = own().filter((s) => s.id !== t.id && !s.d.hub); let i = 0; return give(l, () => ({ k: 'guard', id: t.id, i: i++, n: l.length })); }
        case 'mine': { const t = this.get(c.id); if (!t || !(t.ore > 0)) return false; const l = own().filter((s) => s.d.hold); return give(l, () => ({ k: 'mine', id: t.id })); }
        case 'dock': { const l = own().filter((s) => s.d.cls < 2); if (!l.length) return false; return give(l, (s) => { const h = this.port(s); return h && { k: 'dock', id: h.id }; }); }
        case 'home': { const l = own().filter((s) => s.d.hold && s.load > 0); return give(l, () => ({ k: 'mine', id: 0, back: true })); }
        case 'stop': for (const s of own()) { s.o = null; s.next = []; s.home = { x: s.x, y: s.y, z: s.z }; s.idle = true; } return true;
        case 'stance': for (const s of own()) { s.stance = c.v; if (s.o && s.o.auto) s.o = null; } return true;
        case 'form': p.form = c.v; return true;
        case 'act': { let n = 0; for (const s of own()) if (s.d.act && (!c.v || s.d.act === c.v) && s.wait <= 0) { const a = K.ACTS[s.d.act]; s.act = a.last; s.wait = a.wait; n++; this.ev('act', { id: s.id, act: s.d.act }); } return n > 0; }
        case 'build': { const d = T[c.type]; if (!d || !d.cost || this.why(side, c.type)) return false; p.ore -= d.cost; p.queue.push({ type: c.type, t: 0, by: 0, key: this.nextId++ }); return true; }
        case 'cancel': { let i = p.queue.length - 1; while (i >= 0 && p.queue[i].type !== c.type) i--; if (i < 0) return false; p.ore += T[c.type].cost; p.queue.splice(i, 1); return true; }
        case 'tech': { const t = K.TECH[c.id]; if (!t || this.whyTech(side, c.id)) return false; const cost = t.cost[p.up[c.id]]; p.ore -= cost; p.lab.push({ id: c.id, t: 0, cost }); return true; }
        case 'untech': { const i = p.lab.findIndex((q) => q.id === c.id); if (i < 0) return false; p.ore += p.lab[i].cost; p.lab.splice(i, 1); return true; }
      }
      return false;
    }
    // Places for a group round a point, facing the way it travels.
    form(l, c, kind) {
      const m = l.reduce((a, s) => [a[0] + s.x / l.length, a[1] + s.y / l.length, a[2] + s.z / l.length], [0, 0, 0]); let dx = c.x - m[0], dz = c.z - m[2]; const d = hyp(dx, dz) || 1; dx /= d; dz /= d; const out = new Map(), wings = new Map(); for (const s of l) { if (!wings.has(s.wing)) wings.set(s.wing, []); wings.get(s.wing).push(s); }
      const g = [...wings.values()].sort((a, b) => a[0].d.cls - b[0].d.cls || a[0].d.sort - b[0].d.sort), put = (w, x, y, z) => { for (const s of w) { const o = this.slot(s.slot, s.r), X = x + o[0], Z = z + o[2]; out.set(s.id, { x: c.x + X * dz + Z * dx, y: c.y + y + o[1], z: c.z - X * dx + Z * dz }); } };
      if (g.length === 1) { put(g[0], 0, 0, 0); return out; }
      if (kind === 'sphere') { const R = 60 + 62 * Math.sqrt(g.length) + (g[g.length - 1][0].r) * 0.6; g.reverse().forEach((w, i) => { const y = 1 - 2 * (i + 0.5) / g.length, r = Math.sqrt(1 - y * y), a = i * 2.39996; put(w, Math.cos(a) * r * R, y * R * 0.7, Math.sin(a) * r * R); }); return out; }
      let z = 0; for (let k = 0; k < 4; k++) { const row = g.filter((w) => w[0].d.cls === k); if (!row.length) continue; const step = [85, 100, 125, 270][k], cols = kind === 'wall' ? Math.ceil(Math.sqrt(row.length * 2)) : row.length; z -= step * 0.6; row.forEach((w, i) => { const j = i % cols, n = Math.min(cols, row.length - (i - j)), x = (kind === 'wall' ? j - (n - 1) / 2 : (i % 2 ? 1 : -1) * Math.ceil(i / 2)) * step; put(w, x, kind === 'wall' ? ((i / cols | 0) - (Math.ceil(row.length / cols) - 1) / 2) * step * 0.8 : 0, z - (kind === 'wall' ? 0 : Math.abs(x) * 0.55)); }); z -= step * 0.6; }
      return out;
    }
    port(s) { let b = null, bd = 1e9; for (const h of this.ships) if (h.side === s.side && h.d.dock && !h.warp) { const d = near(s, h); if (d < bd) { bd = d; b = h; } } return b; }

    // ---- one step ----
    step() {
      this.tick++; this.time += DT; const L = this.ships;
      for (const s of L) { s.px = s.x; s.py = s.y; s.pz = s.z; s.pq = s.q; } for (const m of this.missiles) { m.px = m.x; m.py = m.y; m.pz = m.z; }
      if (this.tick % 8 === 0) this.look();
      if (this.tick % 10 === 1) this.solid = [...this.rocks.filter((r) => r.kind === 'rock'), ...L.filter((s) => s.d.cls === 3 && !s.in)];
      for (const p of this.sides) this.make(p);
      for (let i = 0; i < L.length; i++) { const s = L[i]; if (s.warp > 0) { s.warp = Math.max(0, s.warp - DT); continue; } if (s.in) { this.berth(s); continue; } this.care(s); this.think(s); this.fly(s); this.shoot(s); }
      this.part(); this.strike(); if (this.script) this.script.step(this);
      if (this.dead) { this.ships = L.filter((s) => !s.gone); this.dead = false; }
      this.rocks = this.rocks.filter((r) => { if (r.ore > 0 || r.kind === 'relic') return true; this.byId.delete(r.id); this.ev('spent', { x: r.x, y: r.y, z: r.z, r: r.r }); return false; });
      if (!this.script && this.winner === null) for (const p of this.sides) if (!this.hub(p.id)) this.end(1 - p.id, 'hub');
    }
    // Who can see whom.
    look() { for (const s of this.ships) { s.seen = 1 << s.side; if (s.d.still && this.env.known) s.seen = 3; } for (const a of this.ships) { if (a.warp > 0 || a.in) continue; for (const b of this.ships) if (b.side !== a.side && !(b.seen >> a.side & 1) && near(a, b) < a.d.see * (b.d.cls === 3 ? 1.35 : 1)) b.seen |= 1 << a.side; } }
    make(p) {
      const hub = this.hub(p.id); if (!hub || hub.warp > 0) return; { const n = K.SCOOP * (this.map ? 1 : 0.5) * DT * p.income; p.ore += n; p.stats.ore += n; } const wing2 = this.ships.find((s) => s.side === p.id && s.type === 'carrier' && !s.warp); for (const q of p.queue) q.on = false;
      const run = (q, from) => { if (!q) return; q.on = true; q.t += DT; if (q.t < T[q.type].time) return; p.queue.splice(p.queue.indexOf(q), 1); this.launch(from, q.type); p.stats.built++; };
      run(p.queue[0], hub); if (wing2) run(p.queue.find((q) => !q.on && T[q.type].cls < 2), wing2);
      const l = p.lab[0]; if (l && (l.t += DT) >= K.TECH[l.id].time[p.up[l.id]]) { p.lab.shift(); p.up[l.id]++; for (const s of this.ships) if (s.side === p.id) this.fit(s); this.ev('tech', { side: p.id, id: l.id }); }
    }
    launch(from, type, n = 0, wing = 0) {
      const f = Q.rot(from.q, 0, 0, 1), d = T[type], big = d.cls === 3, r = big ? from.r * 1.2 + d.r : from.r * 0.1, l = this.spawn(from.side, type, { x: from.x + f[0] * r, y: from.y + f[1] * r, z: from.z + f[2] * r }, { face: f, n, wing }), k = (this.wave = (this.wave || 0) + 1) % 10, a = (k % 5 - 2) * 0.32, c = Math.cos(a), s = Math.sin(a), R = from.r * 1.6 + 230 + d.r * 2 + (k / 5 | 0) * 120;
      const at = { x: from.x + (f[0] * c + f[2] * s) * R, y: from.y + ((k * 7) % 5 - 2) * 34, z: from.z + (f[2] * c - f[0] * s) * R }; for (const q of l) { q.out = 5; q.sp = d.speed * 0.5; const o = this.slot(q.slot, d.r); q.o = { k: 'move', x: at.x + o[0], y: at.y + o[1], z: at.z + o[2], auto: true }; }
      this.ev('built', { side: from.side, type, id: l[0].id }); return l;
    }
    // In a hangar: patched up, and lost wingmates replaced for a share of the price.
    berth(s) {
      const h = this.get(s.in), p = this.sides[s.side]; if (!h || h.gone) { s.in = 0; s.o = null; return; } s.x = h.x; s.y = h.y; s.z = h.z; s.q = h.q; let full = true; for (let i = 0; i < 3; i++) { s.hp[i] = Math.min(s.max[i], s.hp[i] + s.max[i] * 0.14 * DT); if (s.hp[i] < s.max[i]) full = false; } if (!full) return;
      s.in = 0; s.out = 5; s.o = null; const f = Q.rot(h.q, 0, 0, 1); s.sp = s.d.speed * 0.6; const mates = this.ships.filter((q) => q.wing === s.wing), price = s.d.cost / s.d.wing * 0.7; if (mates[0] === s) for (let i = 0; i < s.d.wing && mates.length < s.d.wing; i++) if (!mates.some((q) => q.slot === i) && p.ore >= price) { p.ore -= price; const n = this.spawn(s.side, s.type, h, { face: f, n: 1, wing: s.wing })[0]; n.slot = i; n.out = 5; n.sp = s.sp; mates.push(n); n.o = { k: 'move', x: h.x + f[0] * (h.r * 1.5 + 220) + i * 25, y: h.y, z: h.z + f[2] * (h.r * 1.5 + 220), auto: true }; }
      s.o = { k: 'move', x: h.x + f[0] * (h.r * 1.5 + 220) + s.slot * 25, y: h.y, z: h.z + f[2] * (h.r * 1.5 + 220), auto: true };
    }
    // Shields recover, timers run down, and repair ships mend what is near.
    care(s) {
      const p = this.sides[s.side], calm = this.time - s.hurt, siege = s.act > 0 && s.d.act === 'siege'; s.max[0] > 0 && !this.env.storm && (s.hp[0] = Math.min(s.max[0], s.hp[0] + s.max[0] * DT * (calm > 7 ? 0.05 : 0.008) * (1 + 0.4 * p.up.shield) * (siege ? 5 : 1)));
      if (s.web > 0) s.web -= DT; if (s.act > 0) s.act -= DT; if (s.wait > 0) s.wait -= DT; if (s.out > 0) s.out -= DT;
      if (s.d.hub) s.hp[2] = Math.min(s.max[2], s.hp[2] + 9 * DT);
      const m = s.d.mend || (s.d.hub && HUB); if (m) {
        if ((this.tick + s.id) % 10 === 0) { let b = null, bs = 0; for (const a of this.ships) if (a.side === s.side && a !== s && !a.in && !a.warp && near(a, s) < m.range + a.r) { const miss = (a.max[1] - a.hp[1]) + (a.max[2] - a.hp[2]), v = miss < 5 ? 0 : 1 + miss / (a.max[1] + a.max[2]); if (v > bs) { bs = v; b = a; } } s.mend = b ? b.id : 0; }
        const a = s.mend && this.get(s.mend); if (a && !a.gone) { let n = m.rate * DT; const h = Math.min(n, a.max[2] - a.hp[2]); a.hp[2] += h; n -= h; a.hp[1] = Math.min(a.max[1], a.hp[1] + n); }
      }
      if (s.d.charm && this.tick % 4 === 0) for (const a of this.ships) if (a.side !== s.side && !a.d.hub && !a.in && !a.warp) { const d = near(a, s); if (d < s.d.charm.range) { a.charm += DT * 4 * (a.d.cls === 3 ? 0.5 : 1); a.charmed = this.time; if (a.charm >= s.d.charm.time) { a.side = s.side; a.seen |= 1 << s.side; a.charm = 0; a.o = null; a.next = []; a.wing = ++this.wings; a.home = null; this.ev('charm', { id: a.id }); } } }
      if (s.charm > 0 && this.time - (s.charmed || 0) > 0.5) s.charm = Math.max(0, s.charm - DT * 1.5);
    }

    // ---- deciding where to go: sets s.w (the velocity it wants) and s.face ----
    go(s, x, y, z, slow = 0, stop = 6) { const dx = x - s.x, dy = y - s.y, dz = z - s.z, d = hyp(dx, dy, dz); if (d < stop) { s.w = null; return true; } let v = this.speed(s); if (slow) v = Math.min(v, slow); const k = s.d.cls === 0 ? 0.9 : s.d.cls === 1 ? 0.8 : s.d.cls === 2 ? 0.42 : 0.24; v = Math.min(v, 4 + d * k); s.w = [dx / d * v, dy / d * v, dz / d * v]; return false; }
    foe(s, range, from = s) {
      let b = null, best = 0; const vs = s.d.w.length ? s.d.w[0].vs : [1, 1, 1, 1], bit = s.side;
      for (const t of this.ships) { if (t.side === s.side || !(t.seen >> bit & 1) || t.warp > 0 || t.in) continue; const d = near(t, from) - t.r; if (d > range) continue; const v = (vs[t.d.cls] + 0.04) * (t.d.w.length || t.d.web ? 1 : 0.55) * (t.d.hub || t.d.still ? 0.35 : 1) / (0.35 + Math.max(0, d) / 900); if (v > best) { best = v; b = t; } } return b;
    }
    think(s) {
      s.w = null; s.face = null; if (s.d.still) return; s.scan -= DT; const armed = s.d.w.length || s.d.web, o = s.o, done = () => { s.o = s.next.shift() || null; if (!s.o) s.home = { x: s.x, y: s.y, z: s.z }; };
      if (!o) {
        if (s.d.hold && !s.idle) { const r = this.lode(s, s); if (r || s.load > 0) { s.o = { k: 'mine', id: r ? r.id : 0, auto: true }; return; } }
        if (!s.home) s.home = { x: s.x, y: s.y, z: s.z };
        if (s.scan <= 0) { s.scan = 0.5; if (armed && s.stance !== 'quiet' && !s.d.hub) { const t = this.foe(s, s.stance === 'hunt' ? s.d.see * 1.15 : s.d.reach * 1.25); if (t) { s.o = { k: 'attack', id: t.id, auto: true }; return; } } else if (s.d.mend) { const a = this.ships.find((q) => q.side === s.side && q !== s && !q.in && q.hp[1] + q.hp[2] < (q.max[1] + q.max[2]) * 0.9 && near(q, s) < 1500); s.help = a ? a.id : 0; } }
        const a = s.d.mend && s.help && this.get(s.help); if (a && !a.gone) { if (near(a, s) > s.d.mend.range * 0.7) this.go(s, a.x, a.y, a.z); return; }
        if (hyp(s.x - s.home.x, s.y - s.home.y, s.z - s.home.z) > 60 && !s.d.hub) this.go(s, s.home.x, s.home.y, s.home.z); return;
      }
      if (!o.auto) s.idle = false;
      switch (o.k) {
        case 'move': if (this.go(s, o.x, o.y, o.z, s.act > 0 ? 0 : o.slow, s.d.cls < 2 ? 14 : 20)) done(); return;
        case 'amove': { if (armed && s.scan <= 0) { s.scan = 0.6; const t = this.foe(s, Math.max(s.d.reach * 1.3, 700)); s.prey = t ? t.id : 0; } const t = s.prey && this.get(s.prey); if (t && !t.gone && t.seen >> s.side & 1) this.press(s, t); else if (this.go(s, o.x, o.y, o.z, o.slow, 30)) done(); return; }
        case 'attack': {
          const t = this.get(o.id); if (!t || t.gone || t.side === s.side || !(t.seen >> s.side & 1)) { if (o.auto) s.o = null; else done(); return; }
          if (o.auto && s.home && near(s, s.home) > (s.stance === 'guard' ? 520 : 2000)) { s.o = { k: 'move', ...s.home, auto: true }; return; }
          if (o.auto && s.scan <= 0) { s.scan = 0.9; const n = this.foe(s, s.stance === 'guard' ? s.d.reach * 1.25 : s.d.see * 1.15); if (n) o.id = n.id; } this.press(s, t); return;
        }
        case 'guard': { const t = this.get(o.id); if (!t || t.gone || t.side !== s.side) { done(); return; } if (armed && s.scan <= 0) { s.scan = 0.6; const f = this.foe(s, 760 + t.r, t); s.prey = f ? f.id : 0; } const f = s.prey && this.get(s.prey); if (f && !f.gone && f.seen >> s.side & 1) { this.press(s, f); return; } const a = o.i * 2.39996, R = t.r + s.r + 70 + (o.i % 3) * 30; this.go(s, t.x + Math.cos(a) * R, t.y + (o.i % 3 - 1) * 45, t.z + Math.sin(a) * R); return; }
        case 'mine': this.dig(s, o); return;
        case 'dock': { const h = this.get(o.id); if (!h || h.gone) { const n = this.port(s); if (n) o.id = n.id; else done(); return; } if (near(s, h) < h.r * 0.55 + 40) { s.in = h.id; s.o = null; s.w = null; return; } this.go(s, h.x, h.y, h.z); s.out = 1; return; }
      }
    }
    // Close with a target, each class in its own way.
    press(s, t) {
      const dx = t.x - s.x, dy = t.y - s.y, dz = t.z - s.z, D = hyp(dx, dy, dz) || 1, d = D - t.r, v = this.speed(s), ux = dx / D, uy = dy / D, uz = dz / D, w = s.d.w[0], reach = s.d.reach || s.d.web.range;
      if (s.d.cls === 0) { // strafing runs: in, past, round again
        if (s.brk > 0) { s.brk -= DT; s.w = [s.bd[0] * v, s.bd[1] * v, s.bd[2] * v]; return; } const big = t.d.cls > 1;
        if (d < (big ? (w.look === 'missile' ? 150 : 70) : 26)) { const R = this.rnd, a = R() * TAU, r = Q.rot(s.q, Math.cos(a), Math.sin(a), 0), f = Q.rot(s.q, 0, 0, 1), b = [f[0] * 0.35 + r[0] - ux * 0.5, f[1] * 0.35 + r[1] * 0.8 - uy * 0.5, f[2] * 0.35 + r[2] - uz * 0.5], l = hyp(...b) || 1; s.bd = b.map((k) => k / l); s.brk = big ? 1.5 + R() * 1.6 + t.r / 140 : 0.5 + R() * 0.9; }
        const lead = Math.min(1.2, D / 620), x = dx + t.vx * lead, y = dy + t.vy * lead, z = dz + t.vz * lead, l = hyp(x, y, z) || 1; s.w = [x / l * v, y / l * v, z / l * v]; return;
      }
      if (s.d.cls === 1) { // corvettes circle
        const R = reach * 0.62 + t.r, k = Math.max(-1, Math.min(1, (D - R) / 110)), a = this.time * 0.25 + s.ph; let tx = uy * Math.cos(a) * 0.5 - uz, ty = Math.sin(a) * 0.5, tz = ux; const q = tx * ux + ty * uy + tz * uz; tx -= ux * q; ty -= uy * q; tz -= uz * q; const l = hyp(tx, ty, tz) || 1, g = s.spin * (1 - Math.abs(k)) / l; s.w = [(ux * k + tx * g) * v, (uy * k + ty * g) * v, (uz * k + tz * g) * v]; return;
      }
      const keep = reach * (s.d.cls === 3 ? 0.78 : 0.72); if (d > keep) { this.go(s, t.x - ux * (t.r + keep * 0.9), t.y - uy * (t.r + keep * 0.9), t.z - uz * (t.r + keep * 0.9)); } else if (d < reach * 0.25 && !s.d.hub) s.w = [-ux * v * 0.5, 0, -uz * v * 0.5]; s.face = [ux, uy, uz];
    }
    // The nearest rock worth cutting, preferring those with few harvesters.
    lode(s, from) { const base = this.port(s) || from; let b = null, bd = 1e9; for (const r of this.rocks) { if (r.ore <= 0) continue; const busy = this.ships.reduce((n, q) => n + (q.side === s.side && q !== s && q.o && q.o.k === 'mine' && q.o.id === r.id), 0), d = near(r, from) * 0.6 + near(r, base) + busy * 380; if (d < bd && near(r, base) < 4200) { bd = d; b = r; } } return b; }
    dig(s, o) {
      const p = this.sides[s.side], full = s.d.hold * (1 + 0.35 * p.up.hold); let r = o.id && this.get(o.id); s.cutting = 0;
      if (o.back || s.load >= full || (!r && s.load > 0)) {
        const h = this.port(s); if (!h) return; o.back = true; if (near(s, h) < h.r + s.r + 45) { const n = s.load * p.income; p.ore += n; p.stats.ore += n; s.load = 0; o.back = false; this.ev('haul', { id: s.id, side: s.side, n }); if (!r || r.ore <= 0) { if (s.next.length) { s.o = s.next.shift(); return; } r = this.lode(s, s); o.id = r ? r.id : 0; if (!r) s.o = null; } return; } const dx = s.x - h.x, dz = s.z - h.z, d = hyp(dx, dz) || 1; this.go(s, h.x + dx / d * h.r * 0.9, h.y, h.z + dz / d * h.r * 0.9); return;
      }
      if (!r || r.ore <= 0) { r = this.lode(s, s); if (!r) { s.o = null; s.idle = true; return; } o.id = r.id; }
      const d = near(s, r); if (d > r.r + s.r + 34) { this.go(s, r.x, r.y, r.z); const v = Math.min(1, (d - r.r - s.r - 20) / 70); if (v < 1) s.w = s.w && s.w.map((k) => k * Math.max(0.15, v)); return; }
      s.face = [r.x - s.x, r.y - s.y, r.z - s.z]; s.cutting = r.id; const n = Math.min(r.ore, s.d.cut * (1 + 0.35 * p.up.hold) * DT, full - s.load); r.ore -= n; s.load += n;
    }

    // ---- flight ----
    fly(s) {
      const d = s.d; if (d.still) { if (d.turn) { const g = s.guns[0], t = g && g.t && this.get(g.t); if (t && !t.gone) s.q = this.turn(s.q, Q.look(t.x - s.x, t.y - s.y, t.z - s.z), d.turn * DT); } return; }
      let w = s.w; const turn = d.turn * (s.web > 0 ? 0.5 : 1) * DT; let f = Q.rot(s.q, 0, 0, 1);
      if (w) {
        let l = hyp(w[0], w[1], w[2]); if (l > 0.5) {
          let x = w[0] / l, y = w[1] / l, z = w[2] / l; // steer round anything large in the way
          if (s.out <= 0) for (const b of this.solid) { if (b === s || b.gone || (s.o && s.o.id === b.id && (s.o.k !== 'attack' || d.cls > 0))) continue; const bx = b.x - s.x, by = b.y - s.y, bz = b.z - s.z, a = bx * x + by * y + bz * z, R = b.r + s.r + 14; if (a < 0 || a > R + l * 2.6) continue; const cx = x * a - bx, cy = y * a - by, cz = z * a - bz, c = hyp(cx, cy, cz); if (c > R) continue; const k = (1 - c / R) * 1.5, q = c || 1; x += (c ? cx / q : 0.3) * k; y += (c ? cy / q : 0.9) * k; z += (c ? cz / q : 0.2) * k; }
          const n = hyp(x, y, z) || 1; x /= n; y /= n; z /= n; const fc = s.face && l < this.speed(s) * 0.5 ? s.face : [x, y, z], fl = hyp(...fc) || 1, tx = fc[0] / fl, ty = fc[1] / fl, tz = fc[2] / fl, bank = [2.2, 1.3, 0.35, 0.1][d.cls]; s.q = this.turn(s.q, Q.look(tx, ty, tz, (tx - f[0]) * bank, 1 + (ty - f[1]) * bank * 0.3, (tz - f[2]) * bank), turn); f = Q.rot(s.q, 0, 0, 1);
          const al = Math.max(d.cls < 2 ? 0.5 : 0.12, f[0] * x + f[1] * y + f[2] * z), to = l * al;
          if (d.cls < 2) { s.sp += Math.max(-d.speed * 1.6 * DT, Math.min(d.speed * 1.3 * DT, to - s.sp)); const k = Math.min(1, DT * 4); s.vx += (f[0] * s.sp - s.vx) * k; s.vy += (f[1] * s.sp - s.vy) * k; s.vz += (f[2] * s.sp - s.vz) * k; }
          else { const k = Math.min(1, DT * (d.cls === 2 ? 1.1 : 0.6)); s.vx += (x * to - s.vx) * k; s.vy += (y * to - s.vy) * k; s.vz += (z * to - s.vz) * k; s.sp = to; }
        }
      } else { const k = Math.min(1, DT * [2.2, 1.8, 1.2, 0.7][d.cls]); s.vx -= s.vx * k; s.vy -= s.vy * k; s.vz -= s.vz * k; s.sp -= s.sp * k; const c = s.face || [f[0], f[1] * 0.4, f[2]]; if (s.face || Math.abs(f[1]) > 0.03 || Math.abs(Q.rot(s.q, 1, 0, 0)[1]) > 0.02) s.q = this.turn(s.q, Q.look(c[0], c[1], c[2]), turn * (s.face ? 1 : 0.6)); }
      const e = this.env.well; if (e) { const x = e.x - s.x, y = e.y - s.y, z = e.z - s.z, r = hyp(x, y, z) || 1, g = Math.min(120, e.pull * (1000 / r) ** 1.5) * DT; s.x += x / r * g; s.y += y / r * g; s.z += z / r * g; if (r < e.r) { this.kill(s, null, true); return; } }
      s.x += s.vx * DT; s.y += s.vy * DT; s.z += s.vz * DT;
    }
    turn(a, b, most) { const g = Q.angle(a, b); return g < 1e-3 ? a : Q.mix(a, b, Math.min(1, most / g)); }
    // Nobody shares a place.
    part() {
      const L = this.ships, n = L.length; for (let i = 0; i < n; i++) { const a = L[i]; if (a.in || a.warp > 0 || a.gone) continue; for (let j = i + 1; j < n; j++) { const b = L[j]; if (b.in || b.warp > 0 || b.gone) continue; const x = b.x - a.x, R = (a.r + b.r) * 0.82; if (x > R || x < -R) continue; const y = b.y - a.y, z = b.z - a.z; if (y > R || y < -R || z > R || z < -R) continue; const d2 = x * x + y * y + z * z; if (d2 > R * R || (a.out > 0 && b.d.dock) || (b.out > 0 && a.d.dock)) continue; const d = Math.sqrt(d2) || 0.1, m = (R - d) * 0.12, ka = a.d.still ? 0 : b.d.still ? 1 : b.r * b.r / (a.r * a.r + b.r * b.r), kb = a.d.still ? 1 : 1 - ka, q = m / d; a.x -= x * q * ka; a.y -= y * q * ka; a.z -= z * q * ka; if (!b.d.still) { b.x += x * q * kb; b.y += y * q * kb; b.z += z * q * kb; } } if (a.d.still) continue; for (const r of this.rocks) { if (r.kind !== 'rock') continue; const x = a.x - r.x, y = a.y - r.y, z = a.z - r.z, R = r.r + a.r * 0.7, d2 = x * x + y * y + z * z; if (d2 < R * R) { const d = Math.sqrt(d2) || 0.1, m = (R - d) * 0.2 / d; a.x += x * m; a.y += y * m; a.z += z * m; } } }
    }

    // ---- weapons ----
    // Where a mount is in space.
    muzzle(s, g) { const w = Q.rot(s.q, g.p[0], g.p[1], g.p[2]); return [s.x + w[0], s.y + w[1], s.z + w[2]]; }
    shoot(s) {
      const p = this.sides[s.side], siege = s.act > 0 && s.d.act === 'siege'; if (s.d.web) this.snare(s); if (!s.guns.length || s.out > 3) return; const f = Q.rot(s.q, 0, 0, 1), order = s.o && (s.o.k === 'attack' ? s.o.id : s.prey), main = order && this.get(order);
      for (const g of s.guns) {
        const w = g.w; g.cd -= DT * (siege ? 2 : 1); const ok = (t) => { if (!t || t.gone || t.side === s.side || t.in || t.warp > 0 || !(t.seen >> s.side & 1)) return false; const x = t.x - s.x, y = t.y - s.y, z = t.z - s.z, d = hyp(x, y, z) || 1; return d - t.r * 0.8 < w.range && (w.arc === undefined || w.arc <= -1 || (x * f[0] + y * f[1] + z * f[2]) / d > w.arc - Math.min(0.4, t.r / d * 0.5)); };
        if (ok(main) && w.vs[main.d.cls] > 0.09) g.t = main.id; else if (g.cd <= 0.15 && (this.tick + s.id) % 4 === 0 && (s.stance !== 'quiet' || (s.o && s.o.k === 'attack'))) { let b = null, best = 0; if (ok(this.get(g.t))) { b = this.get(g.t); best = w.vs[b.d.cls] * 1.3 / (0.4 + near(b, s) / 900); } for (const t of this.ships) { if (t.side === s.side) continue; const v = (w.vs[t.d.cls] + 0.01) / (0.4 + Math.max(0, near(t, s) - t.r) / 900) * (t.d.hub ? 0.7 : 1); if (v > best && ok(t)) { best = v; b = t; } } g.t = b ? b.id : 0; }
        if (g.cd > 0) continue; const t = g.t && this.get(g.t); if (!ok(t)) { g.t = 0; continue; }
        const mounts = g.l, i = g.i = (g.i + 1) % mounts.length, m = mounts[i], dmg = w.dmg / g.split * (1 + 0.14 * p.up.guns), from = this.muzzle(s, m), d = hyp(t.x - from[0], t.y - from[1], t.z - from[2]); g.cd = w.every / g.split * (0.9 + this.rnd() * 0.2);
        if (w.look === 'bolt') { const hit = this.rnd() < 0.82; this.flying.push({ t: d / w.fly, id: t.id, by: s.id, side: s.side, dmg: hit ? dmg / 0.82 : 0, w }); this.ev('bolt', { from, id: t.id, by: s.id, w, hit, side: s.side }); }
        else if (w.look === 'missile') { const q = Q.rot(s.q, 0, m.up * 0.3, w.arc < 0 ? 0.3 : 1), o = { id: this.nextId++, x: from[0], y: from[1], z: from[2], vx: s.vx + q[0] * w.fly * 0.5, vy: s.vy + q[1] * w.fly * 0.5, vz: s.vz + q[2] * w.fly * 0.5, to: t.id, by: s.id, side: s.side, dmg, w, t: 0 }; o.px = o.x; o.py = o.y; o.pz = o.z; this.missiles.push(o); this.ev('launch', { from, side: s.side, w }); }
        else { this.beams.push({ a: s.id, m, b: t.id, t: w.burn, last: w.burn, dps: dmg / w.burn, w, side: s.side }); this.ev('beam', { from, by: s.id, id: t.id, w, side: s.side }); }
      }
    }
    // The drive web of a web corvette.
    snare(s) { s.webcd = (s.webcd || 0) - DT; if (s.webcd > 0 || s.stance === 'quiet') return; const w = s.d.web; let b = null, best = 0; for (const t of this.ships) { if (t.side === s.side || t.d.hub || t.d.still || t.in || t.warp > 0 || !(t.seen >> s.side & 1) || t.web > 1.5 || near(t, s) - t.r > w.range) continue; const v = 1 + t.d.cls + (s.o && s.o.id === t.id ? 9 : 0); if (v > best) { best = v; b = t; } } if (!b) { s.webcd = 0.4; return; } b.web = w.last; b.webK = b.d.cls === 3 ? 0.55 : w.slow; s.webcd = w.every; this.ev('web', { by: s.id, id: b.id }); }
    strike() {
      this.flying = this.flying.filter((b) => { if ((b.t -= DT) > 0) return true; const t = this.get(b.id); if (b.dmg && t && !t.gone && t.kind === 'ship') this.harm(t, b.dmg, b.w, b.by, b.side); return false; });
      this.beams = this.beams.filter((b) => { b.t -= DT; const a = this.get(b.a), t = this.get(b.b); if (b.t <= 0 || !a || a.gone || !t || t.gone || t.side === b.side) return false; this.harm(t, b.dps * DT, b.w, b.a, b.side); return true; });
      this.missiles = this.missiles.filter((m) => {
        m.t += DT; let t = this.get(m.to); if (t && (t.gone || t.in)) t = null; if (!t && !m.lost) m.lost = m.t; if (m.t > 9 || (m.lost && m.t - m.lost > 1.2)) { this.ev('puff', { x: m.x, y: m.y, z: m.z }); return false; }
        if (t) { const x = t.x - m.x, y = t.y - m.y, z = t.z - m.z, d = hyp(x, y, z) || 1, v = m.w.fly * Math.min(1.25, 0.6 + m.t * 0.6), k = Math.min(1, DT * (1.4 + m.t * 2.6)); if (d < t.r * 0.62 + v * DT + 4) { this.harm(t, m.dmg, m.w, m.by, m.side); this.ev('blast', { x: m.x, y: m.y, z: m.z, id: t.id, size: m.w.size }); return false; } m.vx += (x / d * v - m.vx) * k; m.vy += (y / d * v - m.vy) * k; m.vz += (z / d * v - m.vz) * k; }
        m.x += m.vx * DT; m.y += m.vy * DT; m.z += m.vz * DT; return true;
      });
    }
    // Shields first, then armour, then the hull.
    harm(t, dmg, w, by, side) {
      if (this.env.safe === t.side) return; if (t.ward) { this.ev('hit', { id: t.id, by, layer: 0, w }); return; } dmg *= w.vs[t.d.cls]; t.hurt = this.time; let hit = -1; for (let i = 0; i < 3 && dmg > 0; i++) { if (t.hp[i] <= 0) continue; const k = w.layer[i], n = Math.min(t.hp[i], dmg * k); t.hp[i] -= n; dmg -= n / k; if (hit < 0) hit = i; } this.ev('hit', { id: t.id, by, layer: hit, w });
      const a = this.get(by); if (a && !a.gone && !t.o && t.stance !== 'quiet' && t.d.w.length && !t.d.hub && !t.d.still && a.side !== t.side && a.seen >> t.side & 1) t.o = { k: 'attack', id: a.id, auto: true };
      if (t.hp[2] <= 0) this.kill(t, side);
    }
    kill(t, side, quiet = false) {
      if (t.gone) return; t.gone = true; this.dead = true; this.byId.delete(t.id); const p = this.sides[t.side]; p.stats.lost++; if (side !== null && side !== undefined && this.sides[side]) this.sides[side].stats.killed++;
      this.ev('die', { x: t.x, y: t.y, z: t.z, r: t.r, cls: t.d.cls, type: t.type, side: t.side, q: t.q, v: [t.vx, t.vy, t.vz], hub: t.d.hub, id: t.id });
      if (!quiet && t.d.cls >= 2 && t.d.cost) { const n = Math.round(t.d.cost * 0.3); this.addRock({ kind: 'wreck', x: t.x, y: t.y, z: t.z, q: t.q, r: t.r * 0.7, scale: 1, ore: n, max: n, model: K.modelOf(p.faction, t.type), v: [t.vx * 0.2, t.vy * 0.2, t.vz * 0.2] }); }
    }
    // A fleet as a short list, to carry to the next system.
    fleet(side) { const g = new Map(); for (const s of this.ships) if (s.side === side && !s.d.still) { const w = g.get(s.wing) || { type: s.type, n: 0, hp: 0 }; w.n++; w.hp += (s.hp[1] + s.hp[2]) / (s.max[1] + s.max[2]); g.set(s.wing, w); } return [...g.values()].map((w) => ({ type: w.type, n: w.n, hp: Math.round(w.hp / w.n * 100) / 100 })); }
  };
  const HUB = { rate: 55, range: 620 };
})(globalThis.K);
