// Ashen Banner — battle flow, input, enemy AI, combat animation, sound.
// Turn order is initiative: every round all units act fastest-first.

import { CHAPTERS, COMPANY, CLASSES } from './config.js';
import {
  makeRng, makeUnit, movementRange, pathTo, attackTilesFrom, threatTiles,
  targetsFrom, forecast, healAmount, initiativeOrder, unitAt, key, dist,
} from './board.js';
import { draw, TILE, BX, BY, tileCX, tileCY } from './render.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const G = {
  screen: 'title', chapterIdx: 0, chapter: CHAPTERS[0], map: CHAPTERS[0].map,
  units: [], company: [], order: [], queue: [], active: null,
  round: 1, totalRounds: 0, phase: 'idle', cursor: { x: 1, y: 4 },
  inspect: null, moveTiles: null, attackTiles: null, targets: null,
  forecast: null, forecastTarget: null, pathPreview: null,
  buttons: [], buttonRects: [], log: [], banner: null,
  floaters: [], projectiles: [], showDanger: false, threat: null,
  showHelp: false, busy: false, movedFrom: null, hasMoved: false,
  seed: Number(params.get('seed')) || (Date.now() % 100000),
  fast: params.has('fast'), auto: params.has('auto'),
  muted: false, shot: params.get('shot'),
};
G.rng = makeRng(G.seed);
window.__G = G;

const sleep = (ms) => new Promise((r) => setTimeout(r, G.fast ? Math.min(ms, 4) : ms));
const now = () => performance.now();

function logLine(s) {
  G.log.push(s);
  if (G.log.length > 30) G.log.shift();
}
function banner(title, sub = '', dur = 1700) {
  if (!G.fast) G.banner = { title, sub, t0: now(), dur };
}
function floater(u, text, color, big = false, dur) {
  G.floaters.push({ x: u.px, y: u.py - 44, text, color, big, t0: now(), dur });
}

// ---------- sound: tiny WebAudio synth, no assets ----------

let audio = null;
function tone(freq, dur, type = 'sine', gain = 0.12, slide = 0) {
  if (G.muted || G.shot) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), audio.currentTime + dur);
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + dur);
  } catch { /* sound is garnish */ }
}
const sfx = {
  click: () => tone(660, 0.06, 'triangle', 0.06),
  move: () => tone(220, 0.08, 'triangle', 0.05, 60),
  hit: () => { tone(160, 0.16, 'sawtooth', 0.14, -90); tone(880, 0.08, 'square', 0.05); },
  crit: () => { tone(120, 0.3, 'sawtooth', 0.18, -60); tone(1320, 0.22, 'square', 0.08, 400); },
  miss: () => tone(900, 0.14, 'sine', 0.07, -500),
  heal: () => { tone(523, 0.18, 'sine', 0.1); setTimeout(() => tone(784, 0.24, 'sine', 0.1), 110); },
  death: () => tone(320, 0.5, 'triangle', 0.13, -220),
  level: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'triangle', 0.11), i * 105)),
  horn: () => { tone(196, 0.55, 'sawtooth', 0.1); tone(294, 0.55, 'sawtooth', 0.07); },
  win: () => [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.34, 'triangle', 0.12), i * 150)),
};

// ---------- setup ----------

function place(u, x, y) {
  u.x = x; u.y = y; u.px = tileCX(x); u.py = tileCY(y);
}

function loadChapter(idx) {
  G.chapterIdx = idx;
  G.chapter = CHAPTERS[idx];
  G.map = G.chapter.map;
  const alive = G.company.filter((u) => u.alive);
  alive.forEach((u, i) => {
    const [x, y] = G.chapter.deploy[i];
    place(u, x, y);
    u.acted = false; u.guarding = false; u.fade = 1; u.flash = 0; u.lunge = 0;
  });
  const enemies = G.chapter.enemies.map((spec) => {
    const u = makeUnit(spec, 'enemy');
    place(u, spec.x, spec.y);
    return u;
  });
  G.units = [...G.company, ...enemies];
  G.round = 1;
  G.order = initiativeOrder(G.units);
  G.queue = [];
  G.active = null;
  G.forecast = null; G.moveTiles = null; G.attackTiles = null; G.targets = null;
  G.threat = threatTiles(G, 'player');
  logLine(G.chapter.title + ' — ' + G.chapter.objective + '.');
}

function newGame() {
  G.rng = makeRng(G.seed);
  G.company = COMPANY.map((spec) => makeUnit(spec, 'player'));
  G.totalRounds = 0;
  G.log = [];
  loadChapter(0);
}

function refreshThreat() {
  G.threat = threatTiles(G, 'player');
}

// ---------- turn flow ----------

async function startBattle() {
  G.screen = 'battle';
  G.queue = [...G.order];
  banner(G.chapter.title, G.chapter.objective, 1800);
  await sleep(G.fast ? 0 : 900);
  nextTurn();
}

function checkEnd() {
  const leader = G.company.find((u) => u.leader);
  if (!leader.alive || G.company.every((u) => !u.alive)) {
    G.screen = 'defeat';
    G.active = null;
    logLine('Rowan has fallen. The banner falls with him.');
    return true;
  }
  const boss = G.units.find((u) => u.boss && u.side === 'enemy');
  const enemiesLeft = G.units.some((u) => u.alive && u.side === 'enemy');
  if (G.chapterIdx === 0 && !enemiesLeft) {
    G.screen = 'clear';
    G.active = null;
    sfx.win();
    logLine('The warband is routed. The ford is ours.');
    return true;
  }
  if (G.chapterIdx === 1 && boss && !boss.alive) {
    G.screen = 'victory';
    G.active = null;
    sfx.win();
    logLine('Morvain falls. Bannerfall Keep is free.');
    if (G.auto) window.__result = 'victory';
    return true;
  }
  if (G.screen === 'defeat' && G.auto) window.__result = 'defeat';
  return false;
}

async function nextTurn() {
  if (checkEnd()) { refreshButtons(); return; }
  let unit = null;
  while (G.queue.length) {
    const cand = G.queue.shift();
    if (cand.alive) { unit = cand; break; }
  }
  if (!unit) {
    // new round
    G.round++;
    G.totalRounds++;
    for (const u of G.units) u.acted = false;
    const re = G.chapter.reinforcements;
    if (re && G.round === re.round && !re.done) {
      re.done = true;
      for (const spec of re.units) {
        const u = makeUnit(spec, 'enemy');
        let spot = { x: spec.x, y: spec.y };
        if (unitAt(G, spot.x, spot.y)) {
          outer: for (let r = 1; r < 4; r++) {
            for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
              const x = spec.x + dx, y = spec.y + dy;
              if (x >= 0 && y >= 0 && x < 12 && y < 9 && !unitAt(G, x, y) &&
                  G.map[y][x] !== '#' && G.map[y][x] !== '~' && G.map[y][x] !== 'M') {
                spot = { x, y }; break outer;
              }
            }
          }
        }
        place(u, spot.x, spot.y);
        G.units.push(u);
        floater(u, 'Reinforcement!', '#ff9d8a', true);
      }
      banner('⚠ Reinforcements', re.note, 1900);
      sfx.horn();
      logLine(re.note);
      refreshThreat();
      await sleep(G.fast ? 0 : 1100);
    }
    G.order = initiativeOrder(G.units);
    G.queue = [...G.order];
    logLine('— Round ' + G.round + ' —');
    return nextTurn();
  }
  G.active = unit;
  G.inspect = unit;
  G.cursor = { x: unit.x, y: unit.y };
  G.hasMoved = false;
  G.movedFrom = null;
  G.forecast = null; G.forecastTarget = null; G.pathPreview = null;
  if (unit.guarding) unit.guarding = false;
  // fort / village recovery at the start of the unit's turn
  const terr = G.map[unit.y][unit.x];
  const healFrac = terr === 'T' ? 0.25 : terr === 'V' ? 0.2 : 0;
  if (healFrac && unit.hp < unit.maxHp) {
    const amt = Math.min(unit.maxHp - unit.hp, Math.ceil(unit.maxHp * healFrac));
    unit.hp += amt;
    floater(unit, '+' + amt, '#8fe3b0');
    logLine(unit.name + ' recovers ' + amt + ' HP on the ' + (terr === 'T' ? 'fort' : 'village') + '.');
  }
  if (unit.side === 'enemy' || G.auto) {
    G.phase = 'enemy';
    G.moveTiles = null; G.attackTiles = null; G.targets = null;
    refreshButtons();
    await sleep(G.fast ? 0 : 420);
    await aiAct(unit);
    endTurn();
  } else {
    G.phase = 'move';
    showMoveOverlay(unit);
    refreshButtons();
  }
}

function showMoveOverlay(unit) {
  const { stops } = movementRange(G, unit);
  G.moveTiles = stops;
  const red = new Map();
  for (const node of stops.values()) {
    for (const t of attackTilesFrom(unit, node.x, node.y)) {
      const terr = G.map[t.y][t.x];
      if (!stops.has(key(t.x, t.y)) && terr !== '~' && terr !== '#' && terr !== 'M') {
        red.set(key(t.x, t.y), t);
      }
    }
  }
  G.attackTiles = [...red.values()];
  G.targets = reachableTargets(unit, stops);
}

function reachableTargets(unit, stops) {
  const found = new Map();
  for (const node of stops.values()) {
    for (const t of targetsFrom(G, unit, node.x, node.y)) found.set(t.id, t);
  }
  return [...found.values()];
}

function showActionOverlay(unit) {
  G.moveTiles = null;
  G.attackTiles = attackTilesFrom(unit, unit.x, unit.y);
  G.targets = targetsFrom(G, unit);
}

function endTurn() {
  if (G.active) G.active.acted = true;
  G.active = null;
  G.moveTiles = null; G.attackTiles = null; G.targets = null;
  G.forecast = null; G.forecastTarget = null; G.pathPreview = null;
  refreshThreat();
  if (!checkEnd()) {
    G.busy = true;
    sleep(G.fast ? 0 : 260).then(() => { G.busy = false; nextTurn(); });
  }
  refreshButtons();
}

// ---------- movement & combat animation ----------

async function animateMove(unit, path) {
  if (path.length < 2) return;
  sfx.move();
  for (const step of path.slice(1)) {
    const x0 = unit.px, y0 = unit.py;
    const x1 = tileCX(step.x), y1 = tileCY(step.y);
    const dur = G.fast ? 2 : 105;
    const t0 = now();
    await new Promise((resolve) => {
      const tick = () => {
        const f = Math.min(1, (now() - t0) / dur);
        unit.px = x0 + (x1 - x0) * f;
        unit.py = y0 + (y1 - y0) * f - Math.sin(f * Math.PI) * 5;
        if (f < 1) requestAnimationFrame(tick); else resolve();
      };
      tick();
    });
    unit.x = step.x; unit.y = step.y;
  }
  unit.px = tileCX(unit.x); unit.py = tileCY(unit.y);
}

async function moveUnitTo(unit, node) {
  const path = pathTo(node);
  G.movedFrom = { x: unit.x, y: unit.y };
  await animateMove(unit, path);
  G.hasMoved = path.length > 1;
}

async function strike(att, def) {
  const stats = forecast(G, att, def).a;
  const ranged = dist(att, def) > 1;
  if (ranged) {
    G.projectiles.push({
      x1: att.px + 10, y1: att.py - 18, x2: def.px, y2: def.py - 14,
      t0: now(), dur: G.fast ? 4 : 340,
      kind: att.weapon === 'bow' ? 'arrow' : 'fire',
    });
    await sleep(360);
    G.projectiles = [];
  } else {
    att.lunge = 1;
    const dx = Math.sign(def.px - att.px) * 16;
    att.px += dx;
    await sleep(150);
    att.px -= dx; att.lunge = 0;
  }
  const roll = G.rng() * 100;
  if (roll >= stats.hit) {
    floater(def, 'MISS', '#d9d3c3', true);
    sfx.miss();
    logLine(att.name + ' strikes at ' + def.name + ' — missed!');
    await sleep(420);
    return { hit: false, killed: false };
  }
  const crit = G.rng() * 100 < stats.crit;
  const dmg = crit ? stats.dmg * 3 : stats.dmg;
  def.hp = Math.max(0, def.hp - dmg);
  def.flash = 1;
  floater(def, (crit ? 'CRIT ' : '') + '-' + dmg, crit ? '#ffd94d' : '#ff6b5e', crit);
  if (crit) sfx.crit(); else sfx.hit();
  logLine(att.name + ' hits ' + def.name + ' for ' + dmg + (crit ? ' (critical!)' : '') + '.');
  await sleep(480);
  def.flash = 0;
  if (def.hp <= 0 && def.alive) {
    def.alive = false;
    att.kills++;
    floater(def, 'Felled!', '#ffffff', true);
    sfx.death();
    logLine(def.name + ' is felled by ' + att.name + '.');
    const t0 = now();
    while (now() - t0 < (G.fast ? 4 : 520)) {
      def.fade = 1 - (now() - t0) / 520;
      await sleep(30);
    }
    def.fade = 0;
    return { hit: true, killed: true };
  }
  return { hit: true, killed: false };
}

async function gainExp(unit, amount) {
  if (unit.side !== 'player' || !unit.alive) return;
  unit.exp += amount;
  if (unit.exp >= 100) {
    unit.exp -= 100;
    unit.level++;
    unit.maxHp += 2;
    unit.hp = Math.min(unit.maxHp, unit.hp + 6);
    const ups = [];
    for (const stat of ['atk', 'def', 'spd', 'skl', 'res']) {
      if (G.rng() < 0.55) { unit[stat]++; ups.push(stat.toUpperCase()); }
    }
    floater(unit, 'LEVEL UP!', '#ffd94d', true);
    sfx.level();
    logLine(unit.name + ' reaches level ' + unit.level + (ups.length ? ' (+' + ups.join(' +') + ')' : '') + '!');
    await sleep(650);
  }
}

async function resolveCombat(att, def) {
  G.busy = true;
  G.forecast = null; G.forecastTarget = null;
  G.moveTiles = null; G.attackTiles = null; G.targets = null;
  refreshButtons();
  const F = forecast(G, att, def);
  const first = await strike(att, def);
  await gainExp(att, first.killed ? 36 : first.hit ? 13 : 4);
  if (def.alive && F.counter) {
    const back = await strike(def, att);
    await gainExp(def, back.killed ? 36 : back.hit ? 13 : 4);
    await gainExp(att, 5);
  }
  if (att.alive && def.alive && F.attDoubles) {
    const again = await strike(att, def);
    await gainExp(att, again.killed ? 36 : 8);
  } else if (att.alive && def.alive && F.defDoubles && F.counter) {
    await strike(def, att);
  }
  G.busy = false;
  endTurn();
}

async function resolveHeal(cleric, ally) {
  G.busy = true;
  G.forecast = null; G.forecastTarget = null;
  G.attackTiles = null; G.targets = null;
  G.projectiles.push({
    x1: cleric.px + 10, y1: cleric.py - 26, x2: ally.px, y2: ally.py - 16,
    t0: now(), dur: G.fast ? 4 : 380, kind: 'heal',
  });
  await sleep(400);
  G.projectiles = [];
  const amt = Math.min(ally.maxHp - ally.hp, healAmount(cleric));
  ally.hp += amt;
  floater(ally, '+' + amt, '#8fe3b0', true);
  sfx.heal();
  logLine(cleric.name + ' mends ' + ally.name + ' for ' + amt + ' HP.');
  await sleep(460);
  await gainExp(cleric, 16);
  G.busy = false;
  endTurn();
}

// ---------- AI (enemies, and the company in auto/demo mode) ----------

async function aiAct(unit) {
  const { stops } = movementRange(G, unit);
  const foes = G.units.filter((u) => u.alive && u.side !== unit.side);
  if (!foes.length) return;
  // Rough exposure: how many foes could reach a tile next round.
  const exposure = (x, y, exclude = null) => foes.filter((f) =>
    f !== exclude && f.weapon !== 'staff' &&
    Math.abs(f.x - x) + Math.abs(f.y - y) <= f.move + f.range[1]).length;

  if (unit.weapon === 'staff') {
    let best = null;
    for (const node of stops.values()) {
      for (const ally of targetsFrom(G, unit, node.x, node.y)) {
        const score = (ally.maxHp - ally.hp) - node.cost - Math.min(3, exposure(node.x, node.y)) * 2.5;
        if (!best || score > best.score) best = { node, ally, score };
      }
    }
    if (best) {
      await moveUnitTo(unit, best.node);
      await sleep(200);
      // heal without ending the turn twice: inline version
      const amt = Math.min(best.ally.maxHp - best.ally.hp, healAmount(unit));
      best.ally.hp += amt;
      floater(best.ally, '+' + amt, '#8fe3b0', true);
      sfx.heal();
      logLine(unit.name + ' mends ' + best.ally.name + ' for ' + amt + ' HP.');
      await sleep(460);
      return;
    }
    // drift toward the most wounded ally, else hold
    const wounded = G.units.filter((u) => u.alive && u.side === unit.side && u !== unit)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (wounded) {
      let bestNode = null, bestD = 1e9;
      for (const node of stops.values()) {
        const d = Math.abs(node.x - wounded.x) + Math.abs(node.y - wounded.y);
        if (d < bestD) { bestD = d; bestNode = node; }
      }
      if (bestNode) await moveUnitTo(unit, bestNode);
    }
    return;
  }

  // Score every (destination, target) pair.
  const savedX = unit.x, savedY = unit.y;
  let best = null;
  for (const node of stops.values()) {
    unit.x = node.x; unit.y = node.y;
    for (const target of targetsFrom(G, unit, node.x, node.y)) {
      const F = forecast(G, unit, target);
      const strikes = F.attDoubles ? 2 : 1;
      let score = F.a.dmg * strikes * F.a.hit / 100;
      if (F.lethal) score += 70;
      score += (1 - target.hp / target.maxHp) * 14;
      if (target.leader) score += 18;
      if (target.boss && unit.side === 'player') score += 22;
      score -= Math.min(3, exposure(node.x, node.y, target)) *
        (unit.hp < unit.maxHp * 0.45 ? 2.4 : 1.1);
      if (target.weapon === 'staff') score += 10;
      if (F.counter) score -= F.counter.dmg * (F.defDoubles ? 2 : 1) * F.counter.hit / 100 * 0.8;
      const terr = G.map[node.y][node.x];
      if (terr === 'F' || terr === 'T') score += 3;
      if (terr === 'H') score += 2;
      score -= node.cost * 0.4;
      if (!best || score > best.score) best = { node, target, score };
    }
  }
  unit.x = savedX; unit.y = savedY;

  const nearestFoeDist = Math.min(...foes.map((f) => dist(unit, f)));
  if (best && best.score > -6) {
    await moveUnitTo(unit, best.node);
    await sleep(220);
    // resolve combat but keep turn-ending to the caller
    const att = unit, def = best.target;
    const F = forecast(G, att, def);
    const first = await strike(att, def);
    await gainExp(att, first.killed ? 36 : first.hit ? 13 : 4);
    if (def.alive && F.counter) {
      await strike(def, att);
      await gainExp(def, 6);
    }
    if (att.alive && def.alive && F.attDoubles) await strike(att, def);
    else if (att.alive && def.alive && F.defDoubles && F.counter) await strike(def, att);
    return;
  }

  // Bosses hold their ground until the company closes in.
  if (unit.guardAi && nearestFoeDist > 6 && unit.hp >= unit.maxHp && G.round < 7) {
    unit.guarding = true;
    logLine(unit.name + ' holds position, guarding.');
    await sleep(300);
    return;
  }
  if (unit.hp <= unit.maxHp * 0.3 && unit.potions > 0 && nearestFoeDist > 2) {
    unit.potions--;
    const amt = Math.min(unit.maxHp - unit.hp, 10);
    unit.hp += amt;
    floater(unit, '+' + amt + ' 🧪', '#8fe3b0');
    logLine(unit.name + ' drinks a potion (+' + amt + ').');
    await sleep(420);
    return;
  }
  // Advance toward the nearest foe, preferring cover.
  let bestNode = null, bestScore = -1e9;
  for (const node of stops.values()) {
    const d = Math.min(...foes.map((f) => Math.abs(node.x - f.x) + Math.abs(node.y - f.y)));
    const terr = G.map[node.y][node.x];
    // Melee closes in; ranged units settle at their longest reach.
    const want = unit.range[1] > 1 ? Math.abs(d - unit.range[1]) : d;
    let score = -want * 4 - node.cost * 0.3;
    // Do not clog a bridge: spread out from allies.
    const alliesNear = G.units.filter((a) => a.alive && a.side === unit.side && a !== unit &&
      Math.abs(a.x - node.x) + Math.abs(a.y - node.y) <= 1).length;
    score -= alliesNear * 1.6;
    if (terr === 'F' || terr === 'T') score += 3;
    if (terr === 'H') score += 2;
    // archers and mages keep a little distance
    if (unit.range[1] > 1 && d === 1) score -= 8;
    score -= Math.min(3, exposure(node.x, node.y)) * (unit.def >= 8 ? 0.4 : 1.0);
    if (unit.range[1] === 1 && d === 1) score += 6; // melee wants contact
    if (score > bestScore) { bestScore = score; bestNode = node; }
  }
  if (bestNode && (bestNode.x !== unit.x || bestNode.y !== unit.y)) {
    await moveUnitTo(unit, bestNode);
    logLine(unit.name + ' advances.');
    await sleep(160);
  }
}

// ---------- player actions ----------

function refreshButtons() {
  if (G.screen !== 'battle' || !G.active || G.active.side !== 'player' || G.busy || G.phase === 'anim' || G.phase === 'enemy') {
    G.buttons = [
      { id: 'danger', label: G.showDanger ? 'Danger: on' : 'Danger (D)' },
      { id: 'help', label: 'Help (H)' },
    ];
    return;
  }
  const u = G.active;
  const btns = [];
  if (G.phase === 'forecast' && G.forecastTarget) {
    btns.push({ id: 'confirm', label: u.weapon === 'staff' ? '✓ Heal' : '⚔ Strike!', primary: true });
    btns.push({ id: 'back', label: '← Back' });
  } else {
    const targets = G.targets || [];
    if (targets.length) {
      btns.push({
        id: 'attack', primary: true,
        label: u.weapon === 'staff' ? '✚ Heal…' : '⚔ Attack…',
      });
    }
    btns.push({ id: 'guard', label: '🛡 Guard' });
    btns.push({ id: 'potion', label: '🧪 Potion ×' + u.potions, enabled: u.potions > 0 && u.hp < u.maxHp });
    btns.push({ id: 'wait', label: 'Wait' });
    if (G.hasMoved) btns.push({ id: 'undo', label: '↩ Undo move' });
  }
  btns.push({ id: 'danger', label: G.showDanger ? 'Danger: on' : 'Danger (D)' });
  btns.push({ id: 'help', label: 'Help (H)' });
  G.buttons = btns;
}

async function playerMoveTo(node) {
  G.busy = true;
  G.pathPreview = null;
  await moveUnitTo(G.active, node);
  G.busy = false;
  G.phase = 'action';
  showActionOverlay(G.active);
  refreshButtons();
}

function openForecast(target) {
  const u = G.active;
  G.phase = 'forecast';
  G.forecastTarget = target;
  G.inspect = target;
  if (u.weapon === 'staff') {
    G.forecast = { heal: true, att: u, def: target, amount: Math.min(target.maxHp - target.hp, healAmount(u)) };
  } else {
    G.forecast = forecast(G, u, target);
  }
  sfx.click();
  refreshButtons();
}

function closeForecast() {
  G.forecast = null;
  G.forecastTarget = null;
  G.phase = G.hasMoved ? 'action' : 'move';
  if (G.phase === 'move') showMoveOverlay(G.active);
  else showActionOverlay(G.active);
  G.inspect = G.active;
  refreshButtons();
}

async function confirmForecast() {
  const u = G.active, target = G.forecastTarget;
  if (!u || !target) return;
  if (u.weapon === 'staff') await resolveHeal(u, target);
  else await resolveCombat(u, target);
}

// Best tile to strike a target from, used when clicking a foe directly.
function bestTileFor(unit, target) {
  const { stops } = movementRange(G, unit);
  let best = null;
  for (const node of stops.values()) {
    const d = Math.abs(target.x - node.x) + Math.abs(target.y - node.y);
    if (d < unit.range[0] || d > unit.range[1]) continue;
    const terr = G.map[node.y][node.x];
    let score = -node.cost * 2;
    if (terr === 'F' || terr === 'T') score += 4;
    if (terr === 'H') score += 3;
    if (!best || score > best.score) best = { node, score };
  }
  return best && best.node;
}

async function clickTile(x, y) {
  if (G.showHelp) { G.showHelp = false; return; }
  if (G.screen !== 'battle' || G.busy || !G.active || G.active.side !== 'player') return;
  const u = G.active;
  const clicked = unitAt(G, x, y);
  G.cursor = { x, y };

  if (G.phase === 'forecast') {
    if (clicked === G.forecastTarget) { await confirmForecast(); return; }
    if (clicked && G.targets && G.targets.includes(clicked)) { openForecast(clicked); return; }
    closeForecast();
    return;
  }

  if (clicked && clicked !== u && G.targets && G.targets.includes(clicked)) {
    if (G.phase === 'move') {
      const node = bestTileFor(u, clicked);
      if (node && (node.x !== u.x || node.y !== u.y)) await playerMoveTo(node);
      else { G.phase = 'action'; showActionOverlay(u); }
    }
    openForecast(clicked);
    return;
  }

  if (G.phase === 'move' && G.moveTiles && G.moveTiles.has(key(x, y)) && !clicked) {
    if (x === u.x && y === u.y) {
      G.phase = 'action'; showActionOverlay(u); refreshButtons();
    } else {
      await playerMoveTo(G.moveTiles.get(key(x, y)));
    }
    return;
  }
  if (clicked) G.inspect = clicked;
}

async function pressButton(id) {
  sfx.click();
  if (id === 'help') { G.showHelp = !G.showHelp; return; }
  if (id === 'danger') {
    G.showDanger = !G.showDanger;
    refreshThreat();
    refreshButtons();
    return;
  }
  if (id === 'start') { G.screen = 'intro'; return; }
  if (id === 'begin') { startBattle(); return; }
  if (id === 'next') {
    for (const u of G.company) {
      if (u.alive) u.hp = Math.min(u.maxHp, u.hp + Math.ceil(u.maxHp / 2));
    }
    G.totalRounds += 0; // rounds already counted per chapter
    loadChapter(1);
    G.screen = 'intro';
    return;
  }
  if (id === 'again') {
    G.seed = (Date.now() % 100000) + 1;
    newGame();
    G.screen = 'intro';
    return;
  }
  if (G.screen !== 'battle' || G.busy || !G.active || G.active.side !== 'player') return;
  const u = G.active;
  if (id === 'confirm') await confirmForecast();
  else if (id === 'back') closeForecast();
  else if (id === 'attack') {
    const targets = G.targets || [];
    if (targets.length === 1) {
      if (G.phase === 'move') {
        const node = bestTileFor(u, targets[0]);
        if (node && (node.x !== u.x || node.y !== u.y)) await playerMoveTo(node);
      }
      openForecast(targets[0]);
    } else if (targets.length > 1) {
      logLine('Choose a ' + (u.weapon === 'staff' ? 'wounded ally' : 'foe') + ' — click a marked unit.');
      G.inspect = targets[0];
    }
  } else if (id === 'guard') {
    u.guarding = true;
    floater(u, '🛡 Guarding', '#cfe8ff');
    logLine(u.name + ' guards (+3 DEF).');
    endTurn();
  } else if (id === 'potion') {
    if (u.potions > 0 && u.hp < u.maxHp) {
      u.potions--;
      const amt = Math.min(u.maxHp - u.hp, 10);
      u.hp += amt;
      floater(u, '+' + amt + ' 🧪', '#8fe3b0', true);
      sfx.heal();
      logLine(u.name + ' drinks a potion (+' + amt + ' HP).');
      endTurn();
    }
  } else if (id === 'wait') {
    logLine(u.name + ' waits.');
    endTurn();
  } else if (id === 'undo' && G.movedFrom) {
    G.busy = true;
    const from = G.movedFrom;
    await animateMove(u, [{ x: u.x, y: u.y }, from]);
    place(u, from.x, from.y);
    G.hasMoved = false;
    G.movedFrom = null;
    G.busy = false;
    G.phase = 'move';
    showMoveOverlay(u);
    refreshButtons();
  }
}

// ---------- input wiring ----------

function canvasPos(evt) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - r.left) * (1280 / r.width),
    y: (evt.clientY - r.top) * (720 / r.height),
  };
}

canvas.addEventListener('click', (evt) => {
  const p = canvasPos(evt);
  for (const b of G.buttonRects) {
    if (b.enabled !== false && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      pressButton(b.id);
      return;
    }
  }
  const tx = Math.floor((p.x - BX) / TILE), ty = Math.floor((p.y - BY) / TILE);
  if (tx >= 0 && ty >= 0 && tx < 12 && ty < 9) clickTile(tx, ty);
  else if (G.showHelp) G.showHelp = false;
});

canvas.addEventListener('mousemove', (evt) => {
  if (G.screen !== 'battle' || G.busy) return;
  const p = canvasPos(evt);
  const tx = Math.floor((p.x - BX) / TILE), ty = Math.floor((p.y - BY) / TILE);
  if (tx < 0 || ty < 0 || tx >= 12 || ty >= 9) return;
  G.cursor = { x: tx, y: ty };
  const hovered = unitAt(G, tx, ty);
  if (hovered && G.phase !== 'forecast') G.inspect = hovered;
  if (G.phase === 'move' && G.moveTiles && G.moveTiles.has(key(tx, ty)) && !hovered) {
    G.pathPreview = pathTo(G.moveTiles.get(key(tx, ty)));
  } else if (G.phase === 'move') {
    G.pathPreview = null;
  }
});

window.addEventListener('keydown', (evt) => {
  const k = evt.key.toLowerCase();
  if (k === 'h') { G.showHelp = !G.showHelp; return; }
  if (k === 'm') { G.muted = !G.muted; logLine('Sound ' + (G.muted ? 'off' : 'on') + '.'); return; }
  if (k === 'd') { pressButton('danger'); return; }
  if (k === 'u') { pressButton('undo'); return; }
  if (k === 'escape') {
    if (G.showHelp) G.showHelp = false;
    else if (G.phase === 'forecast') closeForecast();
    return;
  }
  if (G.screen === 'title' && (k === 'enter' || k === ' ')) { pressButton('start'); return; }
  if (G.screen === 'intro' && (k === 'enter' || k === ' ')) { pressButton('begin'); return; }
  if (G.screen !== 'battle') return;
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d2: [1, 0] };
  if (moves[k]) {
    const [dx, dy] = moves[k];
    G.cursor = {
      x: Math.max(0, Math.min(11, G.cursor.x + dx)),
      y: Math.max(0, Math.min(8, G.cursor.y + dy)),
    };
    const u = unitAt(G, G.cursor.x, G.cursor.y);
    if (u && G.phase !== 'forecast') G.inspect = u;
    evt.preventDefault();
    return;
  }
  if (k === 'enter' || k === ' ') {
    if (G.phase === 'forecast') confirmForecast();
    else clickTile(G.cursor.x, G.cursor.y);
    evt.preventDefault();
  }
  if (k === 'tab') {
    evt.preventDefault();
    const alive = G.units.filter((u) => u.alive);
    const i = alive.indexOf(G.inspect);
    G.inspect = alive[(i + 1) % alive.length];
    G.cursor = { x: G.inspect.x, y: G.inspect.y };
  }
  if (k === 'e') pressButton('wait');
  if (k === 'g') pressButton('guard');
});

// ---------- staged screenshot scenes (real game states) ----------

function stageShot(name) {
  newGame();
  const byName = (n) => G.units.find((u) => u.name === n);
  if (name === 'battle') {
    G.screen = 'battle';
    G.round = 3; G.totalRounds = 2;
    place(byName('Rowan'), 4, 4); byName('Rowan').hp = 22;
    place(byName('Bram'), 5, 3); byName('Bram').hp = 25;
    place(byName('Wren'), 3, 5); byName('Wren').acted = true;
    place(byName('Ilsa'), 6, 4); byName('Ilsa').hp = 17;
    place(byName('Mira'), 4, 5);
    place(byName('Kael'), 5, 6); byName('Kael').acted = true; byName('Kael').hp = 19;
    place(byName('Pell'), 7, 4); byName('Pell').hp = 20;
    place(byName('Hask'), 8, 3); byName('Hask').hp = 18;
    place(byName('Torv'), 8, 5);
    place(byName('Sable'), 10, 2);
    place(byName('Ember'), 10, 6); byName('Ember').hp = 14;
    place(byName('Rusk'), 9, 7);
    place(byName('Vex'), 11, 4);
    G.order = initiativeOrder(G.units);
    G.active = byName('Ilsa');
    G.inspect = G.active;
    G.phase = 'forecast';
    showMoveOverlay(G.active);
    G.targets = targetsFrom(G, G.active);
    G.forecastTarget = byName('Pell');
    G.forecast = forecast(G, G.active, G.forecastTarget);
    G.cursor = { x: 7, y: 4 };
    logLine('Ilsa takes the bridge — ember magic against Pell\'s plate.');
    refreshButtons();
  } else if (name === 'combat') {
    G.screen = 'battle';
    G.round = 5; G.totalRounds = 4;
    place(byName('Rowan'), 10, 4); byName('Rowan').hp = 19; byName('Rowan').lunge = 1;
    place(byName('Bram'), 9, 3); byName('Bram').hp = 21; byName('Bram').acted = true;
    place(byName('Wren'), 8, 2); byName('Wren').acted = true;
    place(byName('Ilsa'), 8, 5); byName('Ilsa').hp = 13;
    place(byName('Mira'), 9, 5);
    place(byName('Kael'), 10, 6); byName('Kael').hp = 16;
    place(byName('Hask'), 8, 3); byName('Hask').hp = 9;
    place(byName('Torv'), 9, 6); byName('Torv').hp = 12;
    place(byName('Sable'), 10, 2);
    place(byName('Ember'), 10, 7); byName('Ember').hp = 8;
    place(byName('Rusk'), 11, 7); byName('Rusk').hp = 15;
    const vex = byName('Vex');
    place(vex, 11, 4); vex.hp = 13;
    G.order = initiativeOrder(G.units);
    G.active = byName('Rowan');
    G.inspect = vex;
    G.phase = 'anim';
    G.cursor = { x: 11, y: 4 };
    byName('Rowan').px += 14;
    G.floaters.push({ x: vex.px - 6, y: vex.py - 58, text: 'CRIT -18', color: '#ffd94d', big: true, t0: now(), dur: 60000 });
    G.floaters.push({ x: byName('Rowan').px - 78, y: byName('Rowan').py - 86, text: 'LEVEL UP!', color: '#9fe8c0', big: false, t0: now(), dur: 60000 });
    logLine('Rowan crits Vex for 18 on the fort steps!');
    refreshButtons();
  } else if (name === 'keep') {
    loadChapter(1);
    G.screen = 'battle';
    G.round = 3; G.totalRounds = 8;
    place(byName('Rowan'), 5, 4); byName('Rowan').hp = 24; byName('Rowan').level = 3;
    place(byName('Bram'), 6, 3); byName('Bram').hp = 27;
    place(byName('Wren'), 2, 2); byName('Wren').level = 2;
    place(byName('Ilsa'), 5, 5); byName('Ilsa').hp = 16;
    place(byName('Mira'), 4, 5);
    place(byName('Kael'), 6, 6); byName('Kael').hp = 21;
    // reinforcements at the gate
    for (const spec of CHAPTERS[1].reinforcements.units) {
      const u = makeUnit(spec, 'enemy');
      place(u, spec.x, spec.y === 4 ? 5 : spec.y);
      G.units.push(u);
    }
    G.order = initiativeOrder(G.units);
    G.active = byName('Rowan');
    G.inspect = byName('Odo');
    G.phase = 'action';
    G.showDanger = true;
    refreshThreat();
    showActionOverlay(G.active);
    G.targets = [];
    G.cursor = { x: 8, y: 4 };
    logLine('A horn sounds — enemy riders at the gate! Danger zone shown.');
    refreshButtons();
  } else if (name === 'victory') {
    loadChapter(1);
    G.screen = 'victory';
    G.round = 7;
    G.totalRounds = 13;
    const stats = [[3, 4, 21], [3, 3, 26], [2, 3, 15], [3, 4, 12], [2, 0, 18], [3, 3, 17]];
    G.company.forEach((u, i) => {
      u.level = stats[i][0]; u.kills = stats[i][1]; u.hp = stats[i][2];
      const [x, y] = CHAPTERS[1].deploy[i];
      place(u, x + 5, y);
    });
    for (const u of G.units) if (u.side === 'enemy') { u.alive = false; u.fade = 0; }
    G.order = initiativeOrder(G.units);
    logLine('Morvain falls. Bannerfall Keep is free.');
  }
  G.busy = true; // staged scenes do not take input
}

// ---------- boot & render loop ----------

newGame();
if (G.shot) stageShot(G.shot);
else if (G.auto) {
  G.screen = 'battle';
  startBattle();
  // auto-advance chapter clear
  setInterval(() => {
    if (G.screen === 'clear') pressButton('next').then(() => pressButton('begin'));
    if (G.screen === 'defeat') window.__result = 'defeat';
  }, 300);
}
if (!G.shot) refreshButtons();

function frame(t) {
  G.floaters = G.floaters.filter((f) => t - f.t0 < (f.dur || 1150));
  draw(G, ctx, t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
