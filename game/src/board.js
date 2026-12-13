// Ashen Banner — board logic: seeded dice, movement ranges, combat math.
// Pure functions over the game state; no drawing, no input.

import { COLS, ROWS, TERRAIN, TRIANGLE, CLASSES } from './config.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const key = (x, y) => x + ',' + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function terrainAt(G, x, y) {
  return TERRAIN[G.map[y][x]];
}

export function unitAt(G, x, y) {
  return G.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

let nextId = 1;
export function makeUnit(spec, side) {
  const cls = CLASSES[spec.cls];
  return {
    id: nextId++, name: spec.name, cls: spec.cls, side,
    x: spec.x ?? 0, y: spec.y ?? 0,
    maxHp: spec.hp, hp: spec.hp, atk: spec.atk, def: spec.def,
    res: spec.res, spd: spec.spd, skl: spec.skl,
    move: cls.move, weapon: cls.weapon, range: cls.range,
    leader: !!spec.leader, boss: !!spec.boss, guardAi: !!spec.guard,
    hair: spec.hair || '#3a2c22',
    alive: true, acted: false, guarding: false, potions: 2,
    level: 1, exp: 0, kills: 0, px: 0, py: 0, flash: 0, lunge: 0, fade: 1,
  };
}

// Dijkstra over terrain costs. Enemies block passage; allies may be passed
// through but not stopped on. Returns Map key -> {x, y, cost, prev}.
export function movementRange(G, unit) {
  const seen = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, prev: null };
  seen.set(key(unit.x, unit.y), start);
  const frontier = [start];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const t = terrainAt(G, x, y);
      if (t.cost >= 99) continue;
      const occ = unitAt(G, x, y);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > unit.move) continue;
      const old = seen.get(key(x, y));
      if (old && old.cost <= cost) continue;
      const node = { x, y, cost, prev: cur };
      seen.set(key(x, y), node);
      frontier.push(node);
    }
  }
  // Tiles the unit may actually stop on.
  const stops = new Map();
  for (const node of seen.values()) {
    const occ = unitAt(G, node.x, node.y);
    if (!occ || occ === unit) stops.set(key(node.x, node.y), node);
  }
  return { seen, stops };
}

export function pathTo(node) {
  const path = [];
  for (let n = node; n; n = n.prev) path.unshift({ x: n.x, y: n.y });
  return path;
}

// Every tile a unit could strike from a given tile (Manhattan ring).
export function attackTilesFrom(unit, x, y) {
  const [lo, hi] = unit.range;
  const tiles = [];
  for (let dx = -hi; dx <= hi; dx++) {
    for (let dy = -hi; dy <= hi; dy++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d < lo || d > hi) continue;
      if (inBoard(x + dx, y + dy)) tiles.push({ x: x + dx, y: y + dy });
    }
  }
  return tiles;
}

// The full danger zone: every tile any living enemy could hit next turn.
export function threatTiles(G, side) {
  const threat = new Set();
  for (const u of G.units) {
    if (!u.alive || u.side === side || u.weapon === 'staff') continue;
    const { stops } = movementRange(G, u);
    for (const node of stops.values()) {
      for (const t of attackTilesFrom(u, node.x, node.y)) threat.add(key(t.x, t.y));
    }
  }
  return threat;
}

export function targetsFrom(G, unit, x = unit.x, y = unit.y) {
  const d = (t) => Math.abs(t.x - x) + Math.abs(t.y - y);
  if (unit.weapon === 'staff') {
    return G.units.filter((u) => u.alive && u.side === unit.side && u !== unit &&
      u.hp < u.maxHp && d(u) >= unit.range[0] && d(u) <= unit.range[1]);
  }
  return G.units.filter((u) => u.alive && u.side !== unit.side &&
    d(u) >= unit.range[0] && d(u) <= unit.range[1]);
}

// One strike's numbers: damage, hit chance, crit chance, and why.
export function strikeStats(G, att, def) {
  const notes = [];
  let atk = att.atk;
  let hit = 82 + att.skl * 2 - def.spd * 2;
  if (TRIANGLE[att.weapon] === def.weapon) { atk += 1; hit += 15; notes.push('weapon advantage'); }
  if (TRIANGLE[def.weapon] === att.weapon) { atk -= 1; hit -= 15; notes.push('weapon disadvantage'); }
  if (att.weapon === 'bow' && def.cls === 'rider') { atk += 4; notes.push('effective vs rider'); }
  const t = terrainAt(G, def.x, def.y);
  const guardDef = def.guarding ? 3 : 0;
  const armor = att.weapon === 'fire' ? def.res : def.def + t.def + guardDef;
  if (att.weapon === 'fire') notes.push('strikes resistance');
  if (t.def) notes.push(def.name + ' on ' + t.name + ' +' + t.def + ' DEF');
  if (guardDef) notes.push(def.name + ' is guarding +3 DEF');
  if (terrainAt(G, att.x, att.y).high && att.range[1] > 1) { hit += 10; notes.push('high ground +10 hit'); }
  const dmg = Math.max(0, atk - armor);
  const crit = Math.max(0, Math.min(40, 4 + att.skl - def.spd));
  return {
    dmg, crit, notes,
    hit: Math.max(5, Math.min(100, hit - t.avo)),
  };
}

export function canCounter(att, def) {
  if (def.weapon === 'staff') return false;
  const d = dist(att, def);
  return d >= def.range[0] && d <= def.range[1];
}

// The forecast panel's whole story, both directions, doubles included.
export function forecast(G, att, def) {
  const a = strikeStats(G, att, def);
  const counter = canCounter(att, def) ? strikeStats(G, def, att) : null;
  return {
    att, def, a, counter,
    attDoubles: att.spd - def.spd >= 4,
    defDoubles: !!counter && def.spd - att.spd >= 4,
    lethal: a.dmg * (att.spd - def.spd >= 4 ? 2 : 1) >= def.hp,
  };
}

export function healAmount(cleric) {
  return 8 + Math.floor(cleric.atk / 2);
}

// Initiative: fastest first, the company wins ties, then by name so the
// order is stable and readable in the turn-order rail.
export function initiativeOrder(units) {
  return units.filter((u) => u.alive).sort((a, b) =>
    b.spd - a.spd ||
    (a.side === b.side ? 0 : a.side === 'player' ? -1 : 1) ||
    a.name.localeCompare(b.name));
}
