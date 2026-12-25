// All the numbers: ships, weapons, upgrades, places and levels.
globalThis.K = globalThis.K || {};
(function (K) {
  K.DT = 1 / 20; // one step of the rules, in seconds
  // Every class of target, in the order used by "vs" below: strike craft, corvettes, frigates, capital ships.
  K.CLASSES = ['Strike craft', 'Corvettes', 'Frigates', 'Capital ships'];
  // Weapons. at: which mounts of the model carry it (a turret kind, or '' for fixed guns). dmg: per shot of one ship's whole battery
  // of that kind, shared between its mounts. every: seconds between shots. vs: how well it does against each class.
  // arc: how far off the bow a fixed gun can fire (cosine). layer: [shield, armour, hull] multipliers.
  const KIN = [0.8, 1.15, 1], BEAM = [1.25, 0.95, 1], BLAST = [0.7, 1.2, 1.1];
  const W = {
    cannon: { look: 'bolt', at: '', dmg: 9, every: 0.4, range: 260, fly: 620, arc: 0.955, vs: [1.25, 0.75, 0.2, 0.09], layer: KIN },
    torpedo: { look: 'missile', at: '', dmg: 98, every: 5.5, range: 420, fly: 230, arc: 0.9, vs: [0.1, 0.35, 1.05, 1.1], layer: BLAST, size: 1.3 },
    repeater: { look: 'bolt', at: 'light', dmg: 24, every: 0.5, range: 360, fly: 620, vs: [1.35, 1.0, 0.36, 0.15], layer: KIN },
    needler: { look: 'bolt', at: '', dmg: 16, every: 0.8, range: 380, fly: 620, arc: 0.7, vs: [0.7, 0.9, 0.6, 0.3], layer: KIN },
    flak: { look: 'bolt', at: 'light', dmg: 62, every: 0.55, range: 460, fly: 640, vs: [1.2, 1.25, 0.6, 0.35], layer: KIN },
    bow: { look: 'bolt', at: '', dmg: 110, every: 2.4, range: 560, fly: 560, arc: 0.9, size: 2.2, vs: [0.05, 0.5, 1.1, 0.9], layer: KIN },
    bow2: { look: 'bolt', at: 'heavy', dmg: 160, every: 2.4, range: 760, fly: 600, size: 2.6, vs: [0.05, 0.4, 1, 0.9], layer: KIN },
    lance: { look: 'beam', at: '', dmg: 640, every: 6.5, range: 760, arc: 0.985, burn: 1.5, vs: [0.03, 0.25, 1.05, 1.45], layer: BEAM },
    popgun: { look: 'bolt', at: 'light', dmg: 14, every: 0.6, range: 380, fly: 620, vs: [1, 0.9, 0.4, 0.2], layer: KIN },
    heavy: { look: 'bolt', at: 'heavy', dmg: 300, every: 2.3, range: 840, fly: 620, size: 2.8, vs: [0.05, 0.45, 1.1, 1.0], layer: KIN },
    battery: { look: 'bolt', at: 'heavy', dmg: 620, every: 2.5, range: 960, fly: 640, size: 3.2, vs: [0.05, 0.4, 1.1, 1.05], layer: KIN },
    screen: { look: 'bolt', at: 'light', dmg: 60, every: 0.5, range: 480, fly: 640, vs: [1.2, 1.1, 0.4, 0.2], layer: KIN },
    salvo: { look: 'missile', at: '', dmg: 170, every: 4.5, range: 700, fly: 260, arc: -1, vs: [0.6, 1.2, 1, 0.8], layer: BLAST, size: 1.6 },
    prow: { look: 'beam', at: '', dmg: 1500, every: 8, range: 960, arc: 0.93, burn: 1.8, vs: [0.03, 0.3, 1.1, 1.35], layer: BEAM },
    eye: { look: 'beam', at: '', dmg: 5200, every: 13, range: 1900, arc: 0.8, burn: 2.6, vs: [0.03, 0.35, 0.7, 1], layer: BEAM, wide: 5 },
    jaws: { look: 'beam', at: '', dmg: 1700, every: 7, range: 1050, arc: -1, burn: 1.6, vs: [0.05, 0.4, 1, 0.9], layer: BEAM },
  };
  // Ships. cls: which class it is hit as. wing: how many are built and commanded together. crew: command points for the wing.
  // hp: [shield, armour, hull] of one craft. r: how much room it takes. see: how far its sensors reach.
  const D = K.TYPES = {
    harvester: { role: 'Harvester', cls: 2, wing: 1, crew: 2, cost: 220, time: 13, hp: [120, 260, 320], speed: 88, turn: 0.9, r: 24, see: 700, hold: 160, cut: 16, w: [], sort: 0 },
    interceptor: { role: 'Interceptors', cls: 0, wing: 5, crew: 4, cost: 260, time: 14, hp: [22, 34, 44], speed: 165, turn: 2.5, r: 8, see: 900, w: [W.cannon], sort: 1, act: 'burn' },
    bomber: { role: 'Bombers', cls: 0, wing: 5, crew: 5, cost: 340, time: 18, hp: [30, 50, 55], speed: 124, turn: 1.6, r: 9, see: 800, w: [W.torpedo], sort: 2, act: 'burn' },
    corvette: { role: 'Gunships', cls: 1, wing: 3, crew: 5, cost: 380, time: 19, hp: [95, 180, 180], speed: 112, turn: 1.5, r: 14, see: 900, w: [W.repeater], sort: 3 },
    warden: { role: 'Web corvettes', cls: 1, wing: 2, crew: 4, cost: 340, time: 18, hp: [120, 170, 190], speed: 112, turn: 1.5, r: 14, see: 900, w: [W.needler], web: { slow: 0.38, range: 420, every: 5, last: 4.5 }, sort: 4 },
    assault: { role: 'Assault frigate', cls: 2, wing: 1, crew: 5, cost: 620, time: 26, hp: [650, 1150, 1000], speed: 62, turn: 0.55, r: 42, see: 1000, w: [W.flak, W.bow], need: 'yard', sort: 5 },
    lance: { role: 'Lance frigate', cls: 2, wing: 1, crew: 6, cost: 760, time: 31, hp: [460, 760, 760], speed: 56, turn: 0.5, r: 44, see: 1000, w: [W.lance], need: 'yard', sort: 6 },
    tender: { role: 'Repair frigate', cls: 2, wing: 1, crew: 5, cost: 580, time: 27, hp: [520, 640, 640], speed: 62, turn: 0.6, r: 40, see: 900, w: [], mend: { rate: 75, range: 460 }, need: 'yard', sort: 7 },
    destroyer: { role: 'Destroyer', cls: 3, wing: 1, crew: 11, cost: 1600, time: 52, hp: [1700, 3000, 2600], speed: 48, turn: 0.32, r: 72, see: 1300, w: [W.heavy, W.popgun, W.salvo], need: 'slip', sort: 8 },
    carrier: { role: 'Carrier', cls: 3, wing: 1, crew: 14, cost: 2100, time: 64, hp: [2800, 3800, 3800], speed: 42, turn: 0.26, r: 100, see: 1500, w: [W.screen], dock: true, need: 'slip', sort: 9, max: 2 },
    battlecruiser: { role: 'Battlecruiser', cls: 3, wing: 1, crew: 22, cost: 3600, time: 95, hp: [4600, 7600, 6400], speed: 38, turn: 0.22, r: 115, see: 1500, w: [W.battery, W.screen, W.prow], need: 'slip', sort: 10, act: 'siege' },
    mothership: { role: 'Mothership', cls: 3, wing: 1, crew: 0, cost: 0, time: 0, hp: [6500, 9500, 10500], speed: 20, turn: 0.1, r: 190, see: 2000, w: [W.battery, W.screen], dock: true, hub: true, sort: 11 },
    // Found on the way, never built.
    depot: { role: 'Supply depot', cls: 3, wing: 1, crew: 0, hp: [1200, 2400, 2400], speed: 0, turn: 0, r: 110, see: 1200, w: [W.bow2, W.popgun], still: true, model: 'x_depot', name: 'Supply depot', sort: 12 },
    siren: { role: 'Siren beacon', cls: 3, wing: 1, crew: 0, hp: [1500, 1600, 1600], speed: 0, turn: 0, r: 60, see: 1000, w: [], still: true, model: 'x_siren', name: 'Siren', sort: 12, charm: { range: 760, time: 11 } },
    cyclops: { role: 'Fortress', cls: 3, wing: 1, crew: 0, hp: [3500, 7500, 7000], speed: 0, turn: 0.09, r: 160, see: 2400, w: [W.eye], still: true, model: 'x_cyclops', name: 'The Cyclops', sort: 12 },
    scylla: { role: 'Fortress', cls: 3, wing: 1, crew: 0, hp: [6000, 9000, 9000], speed: 0, turn: 0.12, r: 130, see: 2000, w: [W.jaws], still: true, model: 'x_scylla', name: 'Scylla', sort: 12 },
    pylon: { role: 'Shield pylon', cls: 3, wing: 1, crew: 0, hp: [2200, 3200, 3200], speed: 0, turn: 0, r: 100, see: 1200, w: [W.popgun], still: true, model: 'x_depot', name: 'Shield pylon', sort: 12 },
  };
  for (const k in D) { const d = D[k]; d.id = k; d.total = d.hp[0] + d.hp[1] + d.hp[2]; d.range = Math.max(0, ...d.w.map((w) => w.range)); d.reach = d.w.length ? d.w[0].range : 0; }
  K.BUILD = Object.values(D).filter((d) => d.cost).map((d) => d.id);
  K.ACTS = {
    burn: { name: 'Afterburn', note: 'Much faster for 6 seconds', last: 6, wait: 28 },
    siege: { name: 'Siege mode', note: 'Holds still for 14 seconds: guns fire twice as fast, and shields recover quickly', last: 14, wait: 45 },
  };
  // Upgrades, bought once per level and good for every ship. need: what must come first.
  K.TECH = {
    yard: { name: 'Frigate yard', note: 'Lets the mothership build frigates', max: 1, cost: [500], time: [32] },
    slip: { name: 'Capital slip', note: 'Lets the mothership build destroyers, carriers and battlecruisers', max: 1, cost: [1300], time: [55], need: 'yard' },
    hold: { name: 'Deeper holds', note: 'Harvesters cut faster and carry 35% more', max: 2, cost: [350, 700], time: [25, 40] },
    guns: { name: 'Gunnery', note: 'All weapons do 14% more damage', max: 3, cost: [450, 900, 1500], time: [30, 45, 60] },
    plate: { name: 'Plating', note: 'Armour and hull are 16% stronger', max: 3, cost: [450, 900, 1500], time: [30, 45, 60] },
    shield: { name: 'Shield lattice', note: 'Shields are 25% stronger and recover faster', max: 2, cost: [500, 1000], time: [32, 50] },
    drive: { name: 'Drive tuning', note: 'Every ship is 10% faster', max: 2, cost: [400, 850], time: [28, 45] },
  };
  K.CREW = 100; // command points: the most a fleet can hold
  K.SCOOP = 4; // ore a mothership makes from dust each second in a single battle, so that nobody is ever stuck
  K.STANCES = { hunt: { name: 'Hunt', note: 'Chase anything in sight' }, guard: { name: 'Guard', note: 'Fight what comes in range, then return' }, quiet: { name: 'Hold fire', note: 'Never shoot unless told to' } };
  K.FORMS = { wedge: { name: 'Wedge' }, wall: { name: 'Wall' }, sphere: { name: 'Sphere' } };

  // The two peoples. mod: small differences in how their ships perform. pal: hull, main stripe, second paint, drive glow, windows.
  K.SIDES = {
    ithaca: {
      name: 'The Returning Fleet', short: 'Ithaca', key: 'i', note: 'Ten years at war, and now going home. Stronger shields, faster ships.',
      ships: { harvester: 'Gleaner', interceptor: 'Swift', bomber: 'Heron', corvette: 'Mastiff', warden: 'Weaver', assault: 'Phalanx', lance: 'Spear', tender: 'Mender', destroyer: 'Ajax', carrier: 'Hestia', battlecruiser: 'Achilles', mothership: 'Anticlea' },
      mod: { shield: 1.15, armour: 1, speed: 1.05 }, pal: [[0.45, 0.46, 0.455], [0.07, 0.25, 0.42], [0.72, 0.40, 0.09], [0.30, 0.68, 1.0], [1.0, 0.80, 0.48]], ui: '#7cc7ff',
    },
    suitors: {
      name: 'The Suitor Houses', short: 'Suitors', key: 's', note: 'They took our home while we were gone. Thicker armour, slower ships.',
      ships: { harvester: 'Tithe', interceptor: 'Dart', bomber: 'Boar', corvette: 'Hound', warden: 'Snare', assault: 'Bulwark', lance: 'Halberd', tender: 'Cupbearer', destroyer: 'Antinous', carrier: 'Banquet', battlecruiser: 'Eurymachus', mothership: 'The Great Hall' },
      mod: { shield: 0.95, armour: 1.12, speed: 0.98 }, pal: [[0.125, 0.115, 0.13], [1.0, 0.66, 0.20], [0.24, 0.022, 0.032], [1.0, 0.36, 0.10], [1.0, 0.45, 0.22]], ui: '#ff8a5c',
    },
  };
  // Unclaimed things: wrecks, gates and old machines, then rock.
  K.NEUTRAL = [[0.36, 0.37, 0.36], [0.45, 0.36, 0.16], [0.20, 0.27, 0.29], [0.45, 0.95, 0.85], [0.75, 0.95, 0.9]];
  K.nameOf = (faction, type) => D[type].name || K.SIDES[faction].ships[type];
  K.modelOf = (faction, type) => D[type].model || K.SIDES[faction].key + '_' + type;

  // Skies. c: the four colours of the nebula. sun: direction, colour, size. rock: two colours, and the ore.
  const sky = (seed, c, sun, sunC, o = {}) => ({ seed, c, sun, sunC, axis: [0.2, 0.9, 0.38], dust: 0.75, fill: [-sun[0], -sun[1] * 0.4, -sun[2]], fillC: c[2].map((v) => v * 0.2 + 0.012), rock: [[0.17, 0.145, 0.125], [0.36, 0.31, 0.27], [0, 0, 0], [0.35, 0.9, 1.0], [0, 0, 0]], amb: 0.035, tint: [1, 1, 1], ...o });
  K.SKIES = {
    ember: sky(1, [[0.018, 0.012, 0.022], [0.10, 0.035, 0.03], [0.62, 0.20, 0.07], [1.0, 0.55, 0.20]], [0.62, 0.36, 0.70], [1.0, 0.80, 0.58], { planet: { at: [-0.72, -0.10, 0.62], r: 0.30, c: [[0.30, 0.13, 0.07], [0.55, 0.30, 0.16], [0.12, 0.05, 0.04]], air: [0.9, 0.45, 0.2], gas: 0, seed: 3 } }),
    harbour: sky(2, [[0.008, 0.016, 0.030], [0.02, 0.07, 0.12], [0.08, 0.34, 0.46], [0.42, 0.72, 0.74]], [-0.70, 0.40, 0.55], [1.0, 0.93, 0.82], { axis: [0.5, 0.8, -0.2], planet: { at: [0.70, -0.18, 0.66], r: 0.42, c: [[0.05, 0.12, 0.22], [0.12, 0.26, 0.30], [0.36, 0.34, 0.24]], air: [0.35, 0.65, 1.0], gas: 0, seed: 8 } }),
    ring: sky(4, [[0.020, 0.014, 0.034], [0.07, 0.035, 0.12], [0.36, 0.14, 0.44], [0.95, 0.60, 0.60]], [0.35, 0.25, -0.90], [1.0, 0.88, 0.80], { axis: [-0.3, 0.9, 0.2], rock: [[0.15, 0.13, 0.16], [0.34, 0.30, 0.36], [0, 0, 0], [1.0, 0.55, 0.95], [0, 0, 0]], planet: { at: [-0.35, 0.14, 0.92], r: 0.52, c: [[0.42, 0.30, 0.30], [0.62, 0.48, 0.38], [0.30, 0.18, 0.26]], air: [0.8, 0.6, 0.7], gas: 1, seed: 5 } }),
    deep: sky(6, [[0.006, 0.010, 0.012], [0.015, 0.045, 0.045], [0.10, 0.30, 0.22], [0.70, 0.85, 0.50]], [-0.45, 0.55, -0.70], [0.92, 1.0, 0.92], { axis: [0.7, 0.6, 0.3], rock: [[0.12, 0.14, 0.13], [0.30, 0.33, 0.29], [0, 0, 0], [0.55, 1.0, 0.45], [0, 0, 0]] }),
    lotus: sky(9, [[0.030, 0.012, 0.030], [0.14, 0.04, 0.10], [0.55, 0.16, 0.30], [1.0, 0.70, 0.62]], [0.20, 0.55, 0.80], [1.0, 0.82, 0.80], { dust: 0.4, haze: [0.42, 0.13, 0.24], amb: 0.07, rock: [[0.17, 0.12, 0.13], [0.38, 0.28, 0.28], [0, 0, 0], [1.0, 0.75, 0.45], [0, 0, 0]] }),
    storm: sky(12, [[0.010, 0.014, 0.024], [0.03, 0.05, 0.09], [0.13, 0.20, 0.36], [0.44, 0.52, 0.72]], [0.80, 0.30, -0.50], [0.85, 0.92, 1.0], { axis: [0.1, 0.7, 0.7], dust: 0.95 }),
    hole: sky(15, [[0.008, 0.006, 0.012], [0.05, 0.02, 0.03], [0.42, 0.16, 0.06], [1.0, 0.62, 0.30]], [0.10, 0.18, 0.98], [1.0, 0.72, 0.45], { hole: true, sunR: 0.0001, axis: [0.05, 0.98, 0.12] }),
    gold: sky(18, [[0.030, 0.020, 0.010], [0.13, 0.08, 0.03], [0.62, 0.40, 0.12], [1.0, 0.86, 0.50]], [0.50, 0.30, 0.80], [1.0, 0.86, 0.60], { sunR: 0.075, rock: [[0.24, 0.17, 0.08], [0.55, 0.40, 0.18], [0, 0, 0], [1.0, 0.78, 0.25], [0, 0, 0]] }),
    home: sky(21, [[0.010, 0.016, 0.032], [0.03, 0.07, 0.13], [0.17, 0.28, 0.42], [0.78, 0.58, 0.40]], [0.66, 0.22, 0.72], [1.0, 0.90, 0.76], { axis: [-0.2, 0.92, 0.3], planet: { at: [-0.62, -0.20, 0.75], r: 0.62, c: [[0.03, 0.10, 0.20], [0.10, 0.22, 0.12], [0.36, 0.31, 0.20]], air: [0.40, 0.70, 1.0], gas: 0, seed: 14 } }),
  };
  // Battlefields for a single battle. belts: groups of rocks as [x, y, z, how many, ore in each, spread]; each is mirrored for the enemy.
  K.MAPS = {
    ember: { name: 'Ember Veil', note: 'Rich belts beside each fleet, one good field between them', sky: 'ember', start: [-2500, 0, -900], belts: [[-2350, -120, 250, 9, 1500, 420], [-1300, 180, -1750, 7, 1500, 380]], mid: [[0, 0, 0, 10, 2400, 520]] },
    harbour: { name: 'Cold Harbour', note: 'Three open lanes, and belts far from help', sky: 'harbour', start: [-2700, 0, 0], belts: [[-2500, 260, -1100, 8, 1500, 400], [-900, -350, 1700, 8, 1900, 420]], mid: [[0, 420, 0, 6, 2600, 380]] },
    ring: { name: 'Broken Ring', note: 'A thick band of rubble to hide and fight in', sky: 'ring', start: [-2300, 0, -1500], belts: [[-1900, 0, -300, 9, 1400, 460], [-600, 60, -1500, 8, 1700, 460]], mid: [[-350, -80, 350, 7, 2000, 420], [350, 80, -350, 7, 2000, 420]], rubble: 2.4 },
    deep: { name: 'The Deep', note: 'Close quarters and little ore. Strike early', sky: 'deep', start: [-1800, 0, 300], belts: [[-1750, 220, -600, 8, 1700, 360]], mid: [[0, -250, 0, 9, 2400, 460]] },
  };
  // How good the computer is. ore: extra income. wait: seconds before its first attack. push: how big an attack it wants.
  K.LEVELS = {
    calm: { name: 'Fair winds', note: 'Slow to build and slow to attack', ore: 0.75, wait: 280, push: 24, miners: 5, think: 2.4, tech: 0.6 },
    fair: { name: 'Open sea', note: 'A steady opponent', ore: 1, wait: 190, push: 30, miners: 7, think: 1.4, tech: 1 },
    rough: { name: 'Wrath of Poseidon', note: 'Quick, greedy, and paid 30% more', ore: 1.3, wait: 140, push: 36, miners: 9, think: 0.8, tech: 1.3 },
  };
})(globalThis.K);
