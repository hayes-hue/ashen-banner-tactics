// Ashen Banner — all painting: terrain, unit silhouettes, panels, overlays.
// Canvas only, no images; every tree, banner and sword is drawn in code.

import { COLS, ROWS, TERRAIN, CLASSES } from './config.js';
import { key, terrainAt } from './board.js';

export const TILE = 62;
export const BX = 24, BY = 76;
export const PX = 796, PW = 460;
export const tileCX = (x) => BX + x * TILE + TILE / 2;
export const tileCY = (y) => BY + y * TILE + TILE / 2;

const PALETTES = {
  dawn: {
    sky: ['#2c3e5e', '#7a5a3a'], grass: ['#5d7d3c', '#547236', '#678a42'],
    panel: '#1d2436', panelEdge: '#c9a24d', ink: '#f2e8d5', dim: '#a89a7d',
  },
  dusk: {
    sky: ['#241a3e', '#6e3350'], grass: ['#4a5d3a', '#435434', '#52663f'],
    panel: '#221a33', panelEdge: '#d98a4d', ink: '#f5e6d8', dim: '#b09a8d',
  },
};

const TEAM = {
  player: { main: '#2e6f8e', dark: '#1d4a61', trim: '#e8c766', banner: '#2e8e6f' },
  enemy:  { main: '#8e2e35', dark: '#5f1d23', trim: '#d9d3c3', banner: '#8e2e35' },
};

function hash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, pal, x, y, w, h, title) {
  ctx.fillStyle = pal.panel;
  rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = pal.panelEdge; ctx.lineWidth = 1.5;
  rr(ctx, x, y, w, h, 10); ctx.stroke();
  if (title) {
    ctx.fillStyle = pal.panelEdge;
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(title.toUpperCase(), x + 12, y + 15);
  }
}

function text(ctx, s, x, y, font, color, align = 'left') {
  ctx.font = font; ctx.fillStyle = color;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function hpBar(ctx, x, y, w, hp, max, h = 7) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x, y, w, h, h / 2); ctx.fill();
  const f = Math.max(0, hp / max);
  ctx.fillStyle = f > 0.5 ? '#58b368' : f > 0.25 ? '#e0a83c' : '#d64541';
  if (f > 0) { rr(ctx, x + 1, y + 1, (w - 2) * f, h - 2, (h - 2) / 2); ctx.fill(); }
}

// ---------- terrain ----------

function drawTile(ctx, G, pal, x, y, t) {
  const px = BX + x * TILE, py = BY + y * TILE;
  const ch = G.map[y][x];
  const g = pal.grass[Math.floor(hash(x, y) * 3)];
  ctx.fillStyle = ch === '~' ? '#2e5f7a' : ch === '#' ? '#4c4653' : g;
  ctx.fillRect(px, py, TILE, TILE);
  // soft checker + grass tufts
  if ((x + y) % 2 === 0 && ch !== '~' && ch !== '#') {
    ctx.fillStyle = 'rgba(255,255,240,0.05)'; ctx.fillRect(px, py, TILE, TILE);
  }
  if ('.RFHV'.includes(ch)) {
    ctx.strokeStyle = 'rgba(30,50,20,0.5)'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
      const gx = px + 8 + hash(x, y, i + 1) * (TILE - 16);
      const gy = py + 10 + hash(x, y, i + 9) * (TILE - 18);
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 2, gy - 6);
      ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 4, gy - 7);
      ctx.stroke();
    }
  }
  if (ch === 'R' || ch === 'G') {
    ctx.fillStyle = '#9a8663';
    ctx.fillRect(px + 4, py + TILE / 2 - 13, TILE - 8, 26);
    ctx.fillStyle = 'rgba(90,70,45,0.6)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(px + 10 + i * 11 + hash(x, y, i) * 4, py + TILE / 2 - 6 + hash(x, y, i + 4) * 12, 3, 0, 7);
      ctx.fill();
    }
  }
  if (ch === '~') {
    ctx.strokeStyle = 'rgba(190,230,245,0.75)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18;
      const off = Math.sin(t / 500 + x * 1.7 + i * 2.1) * 4;
      ctx.beginPath();
      ctx.moveTo(px + 8 + off, wy);
      ctx.quadraticCurveTo(px + TILE / 2 + off, wy - 5, px + TILE - 8 + off, wy);
      ctx.stroke();
    }
  }
  if (ch === '=') {
    ctx.fillStyle = '#8a6a42'; ctx.fillRect(px, py + 8, TILE, TILE - 16);
    ctx.fillStyle = '#77572f';
    for (let i = 0; i < 5; i++) ctx.fillRect(px + 4 + i * 12, py + 8, 3, TILE - 16);
    ctx.fillStyle = '#5d4426';
    ctx.fillRect(px, py + 5, TILE, 5); ctx.fillRect(px, py + TILE - 10, TILE, 5);
  }
  if (ch === 'F') {
    for (const [ox, oy, s] of [[18, 40, 1], [42, 34, 0.85], [30, 48, 0.7]]) {
      const tx = px + ox, ty = py + oy;
      ctx.fillStyle = '#5d4426'; ctx.fillRect(tx - 2, ty - 6 * s, 4, 8 * s);
      ctx.fillStyle = '#2c5230';
      for (let i = 0; i < 3; i++) {
        const w = (22 - i * 5) * s, yy = ty - 6 * s - i * 10 * s;
        ctx.beginPath();
        ctx.moveTo(tx - w / 2, yy); ctx.lineTo(tx + w / 2, yy); ctx.lineTo(tx, yy - 14 * s);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(140,200,120,0.35)';
      ctx.beginPath(); ctx.arc(tx - 3 * s, ty - 26 * s, 4 * s, 0, 7); ctx.fill();
    }
  }
  if (ch === 'H') {
    ctx.fillStyle = '#7d7461';
    ctx.beginPath();
    ctx.moveTo(px + 6, py + TILE - 8);
    ctx.quadraticCurveTo(px + TILE / 2, py + 6, px + TILE - 6, py + TILE - 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#948a72';
    ctx.beginPath();
    ctx.moveTo(px + 20, py + TILE - 8);
    ctx.quadraticCurveTo(px + TILE / 2, py + 16, px + TILE - 18, py + TILE - 8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(60,52,38,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2 - 8, py + 30); ctx.lineTo(px + TILE / 2 + 2, py + 38);
    ctx.lineTo(px + TILE / 2 + 10, py + 28); ctx.stroke();
  }
  if (ch === 'M') {
    ctx.fillStyle = '#5a5468';
    ctx.beginPath();
    ctx.moveTo(px + 2, py + TILE); ctx.lineTo(px + TILE / 2, py + 6); ctx.lineTo(px + TILE - 2, py + TILE);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8e4f0';
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2 - 8, py + 22); ctx.lineTo(px + TILE / 2, py + 6); ctx.lineTo(px + TILE / 2 + 8, py + 22);
    ctx.lineTo(px + TILE / 2 + 2, py + 18); ctx.lineTo(px + TILE / 2 - 3, py + 24);
    ctx.closePath(); ctx.fill();
  }
  if (ch === '#') {
    ctx.fillStyle = '#5d5769'; ctx.fillRect(px + 2, py + 6, TILE - 4, TILE - 6);
    ctx.fillStyle = '#6e6780';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 4 + i * 15, py + 2, 11, 9);
    ctx.strokeStyle = 'rgba(30,26,40,0.6)'; ctx.lineWidth = 1.5;
    for (let r = 0; r < 3; r++) {
      ctx.beginPath(); ctx.moveTo(px + 2, py + 24 + r * 13); ctx.lineTo(px + TILE - 2, py + 24 + r * 13); ctx.stroke();
    }
    ctx.fillStyle = '#8e2e35';
    ctx.fillRect(px + TILE / 2 - 1, py + 12, 2, 20);
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2 + 1, py + 12); ctx.lineTo(px + TILE / 2 + 13, py + 16); ctx.lineTo(px + TILE / 2 + 1, py + 21);
    ctx.closePath(); ctx.fill();
  }
  if (ch === 'T') {
    ctx.fillStyle = '#8d8578'; ctx.fillRect(px + 8, py + 18, TILE - 16, TILE - 22);
    ctx.fillStyle = '#7a7264';
    for (let i = 0; i < 3; i++) ctx.fillRect(px + 9 + i * 16, py + 11, 12, 10);
    ctx.fillStyle = '#4a4238'; ctx.fillRect(px + TILE / 2 - 6, py + TILE - 24, 12, 20);
    ctx.fillStyle = '#2e6f8e';
    ctx.fillRect(px + TILE / 2 - 1, py + 2, 2, 16);
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2 + 1, py + 2); ctx.lineTo(px + TILE / 2 + 14, py + 6); ctx.lineTo(px + TILE / 2 + 1, py + 11);
    ctx.closePath(); ctx.fill();
    text(ctx, '✚', px + TILE - 11, py + 14, 'bold 11px sans-serif', '#bfe8c8', 'center');
  }
  if (ch === 'V') {
    ctx.fillStyle = '#cbb590';
    ctx.fillRect(px + 14, py + 26, 34, 26);
    ctx.fillStyle = '#8e4a2e';
    ctx.beginPath();
    ctx.moveTo(px + 9, py + 28); ctx.lineTo(px + TILE / 2, py + 10); ctx.lineTo(px + TILE - 9, py + 28);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d4426'; ctx.fillRect(px + TILE / 2 - 5, py + 38, 10, 14);
    ctx.fillStyle = '#ffe9a8'; ctx.fillRect(px + 18, py + 33, 7, 7); ctx.fillRect(px + TILE - 25, py + 33, 7, 7);
    text(ctx, '✚', px + TILE - 10, py + 13, 'bold 11px sans-serif', '#d8f5dc', 'center');
  }
  ctx.strokeStyle = 'rgba(20,26,16,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// ---------- units ----------

export function drawUnit(ctx, u, cx, cy, scale = 1, t = 0, opts = {}) {
  const team = TEAM[u.side];
  const s = scale;
  const bob = opts.still ? 0 : Math.sin(t / 420 + u.id * 1.7) * 1.6 * s;
  const y = cy + bob;
  ctx.save();
  if (u.acted && !opts.portrait) ctx.globalAlpha = 0.55;
  if (u.fade < 1) ctx.globalAlpha *= Math.max(0, u.fade);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 24 * s, 17 * s, 5 * s, 0, 0, 7); ctx.fill();

  const rider = u.cls === 'rider';
  if (rider) {
    // horse
    ctx.fillStyle = u.side === 'player' ? '#6b4a2f' : '#4a3436';
    ctx.beginPath(); ctx.ellipse(cx, y + 12 * s, 21 * s, 10 * s, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 19 * s, y + 2 * s, 8 * s, 6 * s, -0.6, 0, 7); ctx.fill();
    ctx.fillRect(cx - 16 * s, y + 16 * s, 4 * s, 10 * s);
    ctx.fillRect(cx + 11 * s, y + 16 * s, 4 * s, 10 * s);
    ctx.strokeStyle = '#2e2018'; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.moveTo(cx - 20 * s, y + 6 * s);
    ctx.quadraticCurveTo(cx - 27 * s, y + 16 * s, cx - 24 * s, y + 24 * s); ctx.stroke();
    ctx.fillStyle = team.main;
    ctx.fillRect(cx - 10 * s, y + 4 * s, 20 * s, 9 * s); // caparison
    ctx.fillStyle = team.trim; ctx.fillRect(cx - 10 * s, y + 11 * s, 20 * s, 2 * s);
  }
  const hipY = rider ? y + 2 * s : y + 22 * s;
  // cape for captain / warlord
  if (u.cls === 'captain' || u.cls === 'warlord') {
    ctx.fillStyle = u.cls === 'captain' ? '#24506e' : '#3a1420';
    ctx.beginPath();
    ctx.moveTo(cx - 11 * s, y - 12 * s);
    ctx.quadraticCurveTo(cx - 20 * s, hipY, cx - 13 * s, hipY + 4 * s);
    ctx.lineTo(cx + 4 * s, hipY + 2 * s);
    ctx.quadraticCurveTo(cx - 4 * s, y - 4 * s, cx - 2 * s, y - 13 * s);
    ctx.closePath(); ctx.fill();
  }
  // legs
  if (!rider) {
    ctx.fillStyle = '#3c3644';
    ctx.fillRect(cx - 8 * s, y + 12 * s, 6 * s, 11 * s);
    ctx.fillRect(cx + 2 * s, y + 12 * s, 6 * s, 11 * s);
    ctx.fillStyle = '#2a2430';
    ctx.fillRect(cx - 9 * s, y + 21 * s, 8 * s, 3 * s);
    ctx.fillRect(cx + 1 * s, y + 21 * s, 8 * s, 3 * s);
  }
  // torso: tunic / robe / plate
  const robe = u.cls === 'mage' || u.cls === 'cleric';
  ctx.fillStyle = u.flash > 0 ? '#ffffff' : team.main;
  ctx.beginPath();
  if (robe) {
    ctx.moveTo(cx - 7 * s, y - 12 * s); ctx.lineTo(cx + 7 * s, y - 12 * s);
    ctx.lineTo(cx + 12 * s, hipY + 2 * s); ctx.lineTo(cx - 12 * s, hipY + 2 * s);
  } else {
    ctx.moveTo(cx - 9 * s, y - 12 * s); ctx.lineTo(cx + 9 * s, y - 12 * s);
    ctx.lineTo(cx + 8 * s, hipY); ctx.lineTo(cx - 8 * s, hipY);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = team.dark;
  ctx.fillRect(cx - 8 * s, y + 2 * s, 16 * s, 3.5 * s); // belt
  ctx.fillStyle = team.trim;
  ctx.fillRect(cx - 2 * s, y + 2 * s, 4 * s, 3.5 * s);
  if (u.cls === 'knight' || u.cls === 'captain' || u.cls === 'warlord') {
    ctx.fillStyle = u.flash > 0 ? '#fff' : '#b9c2cc';
    ctx.beginPath();
    ctx.moveTo(cx - 8 * s, y - 12 * s); ctx.lineTo(cx + 8 * s, y - 12 * s);
    ctx.lineTo(cx + 6 * s, y + 2 * s); ctx.lineTo(cx - 6 * s, y + 2 * s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7d8794'; ctx.lineWidth = 1.2 * s;
    ctx.beginPath(); ctx.moveTo(cx, y - 12 * s); ctx.lineTo(cx, y + 2 * s); ctx.stroke();
  }
  // shield for lancer / knight / captain
  if (['lancer', 'knight', 'captain'].includes(u.cls)) {
    ctx.fillStyle = team.dark;
    ctx.beginPath();
    ctx.moveTo(cx - 16 * s, y - 10 * s); ctx.lineTo(cx - 6 * s, y - 10 * s);
    ctx.lineTo(cx - 6 * s, y + 4 * s); ctx.quadraticCurveTo(cx - 11 * s, y + 12 * s, cx - 16 * s, y + 4 * s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = team.trim; ctx.lineWidth = 1.6 * s; ctx.stroke();
    ctx.fillStyle = team.trim;
    ctx.beginPath(); ctx.arc(cx - 11 * s, y - 2 * s, 2.6 * s, 0, 7); ctx.fill();
  }
  // head
  ctx.fillStyle = '#eec39a';
  ctx.beginPath(); ctx.arc(cx, y - 19 * s, 8 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#2a2018';
  ctx.beginPath(); ctx.arc(cx - 2.8 * s, y - 19 * s, 1.1 * s, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 2.8 * s, y - 19 * s, 1.1 * s, 0, 7); ctx.fill();
  // hair / headgear by class
  if (u.cls === 'mage') {
    ctx.fillStyle = '#4a2e7a';
    ctx.beginPath();
    ctx.moveTo(cx - 12 * s, y - 24 * s); ctx.lineTo(cx + 12 * s, y - 24 * s);
    ctx.lineTo(cx + 3 * s, y - 44 * s); ctx.quadraticCurveTo(cx - 2 * s, y - 38 * s, cx - 4 * s, y - 30 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8c766';
    ctx.beginPath(); ctx.arc(cx + 2 * s, y - 34 * s, 2 * s, 0, 7); ctx.fill();
  } else if (u.cls === 'cleric') {
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath(); ctx.arc(cx, y - 20 * s, 9.5 * s, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillRect(cx - 9.5 * s, y - 21 * s, 3.5 * s, 14 * s);
    ctx.fillRect(cx + 6 * s, y - 21 * s, 3.5 * s, 14 * s);
    ctx.fillStyle = '#c9a24d'; ctx.fillRect(cx - 8 * s, y - 27 * s, 16 * s, 2.4 * s);
  } else if (['knight', 'captain', 'warlord', 'soldier'].includes(u.cls)) {
    ctx.fillStyle = u.cls === 'warlord' ? '#4a4a55' : '#aab6c2';
    ctx.beginPath(); ctx.arc(cx, y - 20 * s, 8.6 * s, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 8.6 * s, y - 20 * s, 17.2 * s, 2.6 * s);
    if (u.cls === 'captain') {
      ctx.fillStyle = '#2e8e6f';
      ctx.beginPath();
      ctx.moveTo(cx, y - 29 * s);
      ctx.quadraticCurveTo(cx + 13 * s, y - 34 * s, cx + 15 * s, y - 24 * s);
      ctx.quadraticCurveTo(cx + 7 * s, y - 26 * s, cx, y - 25 * s);
      ctx.closePath(); ctx.fill();
    }
    if (u.cls === 'warlord') {
      ctx.strokeStyle = '#d9d3c3'; ctx.lineWidth = 3 * s;
      ctx.beginPath(); ctx.moveTo(cx - 8 * s, y - 24 * s);
      ctx.quadraticCurveTo(cx - 16 * s, y - 30 * s, cx - 14 * s, y - 38 * s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 8 * s, y - 24 * s);
      ctx.quadraticCurveTo(cx + 16 * s, y - 30 * s, cx + 14 * s, y - 38 * s); ctx.stroke();
    }
  } else {
    ctx.fillStyle = u.hair;
    ctx.beginPath(); ctx.arc(cx, y - 21 * s, 8.2 * s, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    if (u.cls === 'archer') { // ponytail
      ctx.strokeStyle = u.hair; ctx.lineWidth = 3.4 * s;
      ctx.beginPath(); ctx.moveTo(cx - 7 * s, y - 24 * s);
      ctx.quadraticCurveTo(cx - 13 * s, y - 14 * s, cx - 11 * s, y - 4 * s); ctx.stroke();
    }
  }
  // weapon in the right hand, raised when lunging
  const raise = (u.lunge || 0) * 10 * s;
  const hx = cx + 11 * s, hy = y - 4 * s - raise;
  ctx.strokeStyle = '#eec39a'; ctx.lineWidth = 4 * s;
  ctx.beginPath(); ctx.moveTo(cx + 7 * s, y - 9 * s); ctx.lineTo(hx, hy); ctx.stroke();
  if (u.weapon === 'sword') {
    ctx.strokeStyle = '#dfe7ee'; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 13 * s, hy - 15 * s); ctx.stroke();
    ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 2.4 * s;
    ctx.beginPath(); ctx.moveTo(hx - 3 * s, hy - 4 * s); ctx.lineTo(hx + 4 * s, hy + 3 * s); ctx.stroke();
  } else if (u.weapon === 'lance') {
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 2.8 * s;
    ctx.beginPath(); ctx.moveTo(hx - 4 * s, hy + 16 * s); ctx.lineTo(hx + 7 * s, hy - 26 * s); ctx.stroke();
    ctx.fillStyle = '#dfe7ee';
    ctx.beginPath();
    ctx.moveTo(hx + 7 * s, hy - 33 * s); ctx.lineTo(hx + 11 * s, hy - 24 * s); ctx.lineTo(hx + 4 * s, hy - 23 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = team.banner;
    ctx.beginPath();
    ctx.moveTo(hx + 6 * s, hy - 24 * s); ctx.lineTo(hx + 16 * s, hy - 20 * s); ctx.lineTo(hx + 6 * s, hy - 16 * s);
    ctx.closePath(); ctx.fill();
  } else if (u.weapon === 'axe') {
    const big = u.cls === 'warlord' ? 1.35 : 1;
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.moveTo(hx - 3 * s, hy + 12 * s); ctx.lineTo(hx + 6 * s, hy - 14 * s * big); ctx.stroke();
    ctx.fillStyle = '#c3ccd6';
    ctx.beginPath();
    ctx.moveTo(hx + 6 * s, hy - 18 * s * big);
    ctx.quadraticCurveTo(hx + 19 * s * big, hy - 12 * s * big, hx + 15 * s * big, hy + 1 * s);
    ctx.quadraticCurveTo(hx + 9 * s, hy - 4 * s, hx + 5 * s, hy - 5 * s);
    ctx.closePath(); ctx.fill();
  } else if (u.weapon === 'bow') {
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 2.8 * s;
    ctx.beginPath(); ctx.arc(hx + 2 * s, hy - 6 * s, 15 * s, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,230,0.9)'; ctx.lineWidth = 1.2 * s;
    const bx2 = hx + 2 * s + Math.cos(1.25) * 15 * s;
    ctx.beginPath();
    ctx.moveTo(bx2, hy - 6 * s - Math.sin(1.25) * 15 * s);
    ctx.lineTo(bx2, hy - 6 * s + Math.sin(1.25) * 15 * s); ctx.stroke();
    ctx.strokeStyle = '#d9d3c3'; ctx.lineWidth = 1.8 * s;
    ctx.beginPath(); ctx.moveTo(hx - 4 * s, hy - 6 * s); ctx.lineTo(hx + 13 * s, hy - 6 * s); ctx.stroke();
  } else if (u.weapon === 'staff' || u.weapon === 'fire') {
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 2.8 * s;
    ctx.beginPath(); ctx.moveTo(hx, hy + 14 * s); ctx.lineTo(hx + 3 * s, hy - 22 * s); ctx.stroke();
    const orb = u.weapon === 'fire' ? '#ff8a3c' : '#8fe3b0';
    const glow = ctx.createRadialGradient(hx + 3 * s, hy - 26 * s, 1, hx + 3 * s, hy - 26 * s, 11 * s);
    glow.addColorStop(0, orb); glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(hx + 3 * s, hy - 26 * s, 11 * s, 0, 7); ctx.fill();
    ctx.fillStyle = orb;
    ctx.beginPath(); ctx.arc(hx + 3 * s, hy - 26 * s, 4.4 * s, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// ---------- main draw ----------

export function draw(G, ctx, t) {
  const pal = PALETTES[G.chapter.palette];
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, pal.sky[0]); grad.addColorStop(1, pal.sky[1]);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);

  drawTopBar(G, ctx, pal);
  drawBoard(G, ctx, pal, t);
  drawPanel(G, ctx, pal, t);
  drawBottom(G, ctx, pal);

  if (G.screen === 'title') drawTitle(G, ctx, pal, t);
  if (G.screen === 'intro') drawIntro(G, ctx, pal);
  if (G.screen === 'clear') drawClear(G, ctx, pal, t);
  if (G.screen === 'victory' || G.screen === 'defeat') drawEnd(G, ctx, pal, t);
  if (G.showHelp) drawHelp(G, ctx, pal);
  if (G.banner && t - G.banner.t0 < G.banner.dur) drawBanner(G, ctx, pal, t);
}

function drawTopBar(G, ctx, pal) {
  ctx.fillStyle = 'rgba(12,14,24,0.72)'; ctx.fillRect(0, 0, 1280, 60);
  ctx.fillStyle = pal.panelEdge; ctx.fillRect(0, 60, 1280, 2);
  text(ctx, '⚔ ASHEN BANNER', 24, 30, 'bold 26px Georgia, serif', pal.ink);
  text(ctx, G.chapter.title, 300, 30, 'bold 19px Georgia, serif', pal.panelEdge);
  const alive = (side) => G.units.filter((u) => u.alive && u.side === side).length;
  text(ctx, `Round ${G.round}`, 760, 30, 'bold 19px sans-serif', pal.ink, 'center');
  const phase = G.screen !== 'battle' ? '' :
    G.active ? (G.active.side === 'player' ? `▶ ${G.active.name}'s turn` : `▶ ${G.active.name} (enemy)`) : '';
  text(ctx, phase, 940, 30, 'bold 17px sans-serif',
    G.active && G.active.side === 'enemy' ? '#ff9d8a' : '#9fe8c0', 'center');
  text(ctx, `Company ${alive('player')}  ·  Warband ${alive('enemy')}`, 1256, 30,
    'bold 16px sans-serif', pal.dim, 'right');
}

function drawBoard(G, ctx, pal, t) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  rr(ctx, BX - 6, BY - 6, COLS * TILE + 12, ROWS * TILE + 12, 12); ctx.fill();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, G, pal, x, y, t);

  // danger zone under everything else
  if (G.showDanger && G.threat) {
    ctx.fillStyle = 'rgba(214,48,49,0.17)';
    for (const k of G.threat) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillRect(BX + x * TILE + 1, BY + y * TILE + 1, TILE - 2, TILE - 2);
    }
  }
  // movement + attack overlays for the active unit
  if (G.moveTiles) {
    for (const node of G.moveTiles.values()) {
      ctx.fillStyle = 'rgba(64,140,255,0.34)';
      ctx.fillRect(BX + node.x * TILE + 1, BY + node.y * TILE + 1, TILE - 2, TILE - 2);
      ctx.strokeStyle = 'rgba(170,215,255,0.8)'; ctx.lineWidth = 1.4;
      ctx.strokeRect(BX + node.x * TILE + 2, BY + node.y * TILE + 2, TILE - 4, TILE - 4);
    }
  }
  if (G.attackTiles) {
    for (const tile of G.attackTiles) {
      ctx.fillStyle = 'rgba(255,70,60,0.34)';
      ctx.fillRect(BX + tile.x * TILE + 1, BY + tile.y * TILE + 1, TILE - 2, TILE - 2);
      ctx.strokeStyle = 'rgba(255,180,160,0.9)'; ctx.lineWidth = 1.4;
      ctx.strokeRect(BX + tile.x * TILE + 2, BY + tile.y * TILE + 2, TILE - 4, TILE - 4);
    }
  }
  // path preview
  if (G.pathPreview && G.pathPreview.length > 1) {
    ctx.fillStyle = '#ffe9a8';
    for (const p of G.pathPreview.slice(1)) {
      ctx.beginPath(); ctx.arc(tileCX(p.x), tileCY(p.y), 5, 0, 7); ctx.fill();
    }
    const end = G.pathPreview[G.pathPreview.length - 1];
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3;
    ctx.strokeRect(BX + end.x * TILE + 3, BY + end.y * TILE + 3, TILE - 6, TILE - 6);
  }
  // cursor
  if (G.cursor && G.screen === 'battle') {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
    const cx = BX + G.cursor.x * TILE, cy = BY + G.cursor.y * TILE;
    const L = 14;
    for (const [ox, oy, dx, dy] of [[0, 0, 1, 1], [TILE, 0, -1, 1], [0, TILE, 1, -1], [TILE, TILE, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + ox + dx * L, cy + oy); ctx.lineTo(cx + ox, cy + oy); ctx.lineTo(cx + ox, cy + oy + dy * L);
      ctx.stroke();
    }
  }
  // target markers on foes in range
  if (G.targets) {
    for (const u of G.targets) {
      const bob = Math.sin(t / 240) * 3;
      ctx.fillStyle = u.side === 'enemy' ? '#ff5347' : '#58d68a';
      ctx.beginPath();
      ctx.moveTo(tileCX(u.x) - 8, BY + u.y * TILE + 2 + bob);
      ctx.lineTo(tileCX(u.x) + 8, BY + u.y * TILE + 2 + bob);
      ctx.lineTo(tileCX(u.x), BY + u.y * TILE + 13 + bob);
      ctx.closePath(); ctx.fill();
    }
  }
  // units, back row first
  const sorted = [...G.units].filter((u) => u.alive || u.fade > 0).sort((a, b) => a.py - b.py);
  for (const u of sorted) {
    if (u === G.active && G.screen === 'battle') {
      const pulse = 24 + Math.sin(t / 260) * 3;
      ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(u.px, u.py + 24, pulse, pulse * 0.36, 0, 0, 7); ctx.stroke();
      const bob = Math.sin(t / 280) * 4;
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.moveTo(u.px - 9, u.py - 52 + bob); ctx.lineTo(u.px + 9, u.py - 52 + bob); ctx.lineTo(u.px, u.py - 40 + bob);
      ctx.closePath(); ctx.fill();
    }
    drawUnit(ctx, u, u.px, u.py, 1, t);
    if (u.alive) {
      hpBar(ctx, u.px - 22, u.py + 27, 44, u.hp, u.maxHp, 6);
      text(ctx, String(u.hp), u.px + 27, u.py + 30, 'bold 11px sans-serif', '#fff');
      if (u.boss) text(ctx, '★', u.px - 27, u.py - 34, 'bold 15px sans-serif', '#ffd94d', 'center');
      if (u.guarding) text(ctx, '🛡', u.px + 24, u.py - 34, '13px sans-serif', '#cfe8ff', 'center');
    }
  }
  // projectiles
  for (const p of G.projectiles) {
    const f = Math.min(1, (t - p.t0) / p.dur);
    const x = p.x1 + (p.x2 - p.x1) * f;
    const y = p.y1 + (p.y2 - p.y1) * f - Math.sin(f * Math.PI) * 26;
    if (p.kind === 'arrow') {
      const ang = Math.atan2(p.y2 - p.y1, p.x2 - p.x1);
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(11, 0); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(8, -3.4); ctx.lineTo(8, 3.4); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else {
      const col = p.kind === 'heal' ? '#8fe3b0' : '#ff8a3c';
      const glow = ctx.createRadialGradient(x, y, 1, x, y, 20);
      glow.addColorStop(0, '#fff'); glow.addColorStop(0.35, col); glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, 20, 0, 7); ctx.fill();
    }
  }
  // floating combat text
  for (const f of G.floaters) {
    const age = (t - f.t0) / (f.dur || 1150);
    if (age > 1) continue;
    ctx.globalAlpha = 1 - age * age;
    const scale = f.big ? 30 : 21;
    text(ctx, f.text, f.x, f.y - age * 44, `bold ${scale}px Georgia, serif`, f.color, 'center');
    ctx.globalAlpha = 1;
  }
}

// ---------- side panel ----------

function drawPanel(G, ctx, pal, t) {
  panel(ctx, pal, PX, BY, PW, 150, 'Turn order — fastest acts first');
  const order = G.order || [];
  const cols = 3, cw = (PW - 24) / cols, chh = 20;
  order.slice(0, 15).forEach((u, i) => {
    const x = PX + 12 + (i % cols) * cw;
    const y = BY + 28 + Math.floor(i / cols) * (chh + 2);
    const isActive = u === G.active;
    ctx.fillStyle = isActive ? 'rgba(255,217,77,0.28)' : 'rgba(255,255,255,0.06)';
    rr(ctx, x, y, cw - 6, chh, 6); ctx.fill();
    if (isActive) { ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2; rr(ctx, x, y, cw - 6, chh, 6); ctx.stroke(); }
    ctx.fillStyle = u.side === 'player' ? '#3f9dbd' : '#c0454e';
    ctx.beginPath(); ctx.arc(x + 12, y + chh / 2, 7, 0, 7); ctx.fill();
    text(ctx, CLASSES[u.cls].label[0], x + 12, y + chh / 2 + 0.5, 'bold 10px sans-serif', '#fff', 'center');
    const label = u.acted ? u.name + ' ✓' : u.name;
    text(ctx, label, x + 24, y + chh / 2, 'bold 12.5px sans-serif',
      !u.alive ? '#7a7264' : u.acted ? pal.dim : pal.ink);
    text(ctx, 'SPD ' + u.spd, x + cw - 12, y + chh / 2, '11px sans-serif', pal.dim, 'right');
    if (!u.alive) {
      ctx.strokeStyle = 'rgba(255,90,80,0.8)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x + 22, y + chh / 2); ctx.lineTo(x + cw - 34, y + chh / 2); ctx.stroke();
    }
  });

  if (G.forecast) drawForecast(G, ctx, pal, t);
  else drawUnitCard(G, ctx, pal, t);
  drawButtons(G, ctx, pal);
}

function drawUnitCard(G, ctx, pal, t) {
  const y0 = BY + 162;
  panel(ctx, pal, PX, y0, PW, 252, 'Unit');
  const u = G.inspect || G.active;
  if (!u) {
    text(ctx, 'Hover a unit to inspect it.', PX + 16, y0 + 60, '15px sans-serif', pal.dim);
    return;
  }
  const cls = CLASSES[u.cls];
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  rr(ctx, PX + 14, y0 + 34, 108, 118, 10); ctx.fill();
  const ghost = { ...u, acted: false, fade: 1, flash: 0, lunge: 0 };
  drawUnit(ctx, ghost, PX + 68, y0 + 108, 1.55, t, { portrait: true });
  text(ctx, u.name + (u.boss ? ' ★' : ''), PX + 136, y0 + 48, 'bold 25px Georgia, serif', pal.ink);
  text(ctx, `${cls.label} · Lv ${u.level} · ${u.side === 'player' ? 'Company' : 'Warband'}`,
    PX + 136, y0 + 74, '14px sans-serif', pal.panelEdge);
  hpBar(ctx, PX + 136, y0 + 88, 200, u.hp, u.maxHp, 13);
  text(ctx, `HP ${u.hp} / ${u.maxHp}`, PX + 344, y0 + 95, 'bold 14px sans-serif', pal.ink);
  // EXP
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, PX + 136, y0 + 108, 200, 7, 3); ctx.fill();
  ctx.fillStyle = '#c9a24d'; rr(ctx, PX + 137, y0 + 109, 198 * Math.min(1, u.exp / 100), 5, 2); ctx.fill();
  text(ctx, `EXP ${u.exp}`, PX + 344, y0 + 112, '12px sans-serif', pal.dim);
  const stats = [
    ['ATK', u.atk], ['DEF', u.def], ['RES', u.res],
    ['SPD', u.spd], ['SKL', u.skl], ['MOV', u.move],
  ];
  stats.forEach(([k, v], i) => {
    const x = PX + 136 + (i % 3) * 104, y = y0 + 136 + Math.floor(i / 3) * 30;
    text(ctx, k, x, y, 'bold 12px sans-serif', pal.dim);
    text(ctx, String(v), x + 42, y, 'bold 17px sans-serif', pal.ink);
  });
  const terr = terrainAt(G, u.x, u.y);
  const rng = u.range[0] === u.range[1] ? String(u.range[0]) : u.range[0] + '–' + u.range[1];
  text(ctx, `Weapon: ${u.weapon} (range ${rng})   ·   Potions: ${u.potions}` +
    (u.guarding ? '   ·   Guarding +3 DEF' : ''),
    PX + 16, y0 + 196, 'bold 14px sans-serif', pal.ink);
  text(ctx, `Standing on ${terr.name}` +
    (terr.def ? ` (+${terr.def} DEF, +${terr.avo} avoid)` : '') +
    (terr.heal ? ' — heals each turn' : ''),
    PX + 16, y0 + 218, '13px sans-serif', pal.dim);
  wrapText(ctx, cls.desc, PX + 16, y0 + 238, PW - 32, 13, pal.dim);
}

function wrapText(ctx, s, x, y, maxW, size, color) {
  ctx.font = size + 'px sans-serif';
  const words = s.split(' ');
  let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) {
      text(ctx, line, x, yy, size + 'px sans-serif', color);
      line = ''; yy += size + 4;
    }
    line += w + ' ';
  }
  if (line) text(ctx, line, x, yy, size + 'px sans-serif', color);
}

function drawForecast(G, ctx, pal, t) {
  const y0 = BY + 162;
  const F = G.forecast;
  panel(ctx, pal, PX, y0, PW, 252, F.heal ? 'Heal forecast' : 'Combat forecast');
  const side = (u, x, label, color) => {
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    rr(ctx, x, y0 + 34, 196, 96, 10); ctx.fill();
    const ghost = { ...u, acted: false, fade: 1, flash: 0, lunge: 0 };
    drawUnit(ctx, ghost, x + 42, y0 + 104, 1.15, t, { portrait: true, still: true });
    text(ctx, label, x + 12, y0 + 48, 'bold 11px sans-serif', color);
    text(ctx, u.name, x + 78, y0 + 66, 'bold 20px Georgia, serif', pal.ink);
    text(ctx, CLASSES[u.cls].label, x + 78, y0 + 88, '12px sans-serif', pal.dim);
    hpBar(ctx, x + 12, y0 + 140, 172, u.hp, u.maxHp, 11);
    text(ctx, `${u.hp}/${u.maxHp}`, x + 98, y0 + 146, 'bold 11px sans-serif', '#fff', 'center');
  };
  side(F.att, PX + 14, F.heal ? 'HEALER' : 'ATTACKER', '#9fe8c0');
  text(ctx, '▶', PX + PW / 2, y0 + 82, 'bold 22px sans-serif', pal.panelEdge, 'center');
  side(F.def, PX + PW - 210, F.heal ? 'ALLY' : 'DEFENDER', '#ff9d8a');
  if (F.heal) {
    text(ctx, `Restores ${F.amount} HP`, PX + PW / 2, y0 + 196,
      'bold 22px Georgia, serif', '#8fe3b0', 'center');
    text(ctx, 'Click the ally again (or press Enter) to heal · Esc to cancel',
      PX + PW / 2, y0 + 228, '13px sans-serif', pal.dim, 'center');
    return;
  }
  const row = (label, a, b, y) => {
    text(ctx, label, PX + PW / 2, y, 'bold 12px sans-serif', pal.dim, 'center');
    text(ctx, a, PX + 110, y, 'bold 19px sans-serif', pal.ink, 'center');
    text(ctx, b, PX + PW - 110, y, 'bold 19px sans-serif', pal.ink, 'center');
  };
  row('DMG', F.a.dmg + (F.attDoubles ? ' ×2' : ''),
    F.counter ? F.counter.dmg + (F.defDoubles ? ' ×2' : '') : '—', y0 + 174);
  row('HIT', F.a.hit + '%', F.counter ? F.counter.hit + '%' : '—', y0 + 198);
  row('CRIT', F.a.crit + '%', F.counter ? F.counter.crit + '%' : '—', y0 + 222);
  const notes = [...F.a.notes];
  if (F.lethal) notes.unshift('☠ LETHAL if it lands');
  if (!F.counter) notes.push(F.def.name + ' cannot counter');
  text(ctx, notes.join(' · ') || 'An even exchange', PX + PW / 2, y0 + 248 - 6,
    'bold 12.5px sans-serif', F.lethal ? '#ff9d8a' : pal.panelEdge, 'center');
}

function drawButtons(G, ctx, pal) {
  const y0 = BY + 426;
  G.buttonRects = [];
  const btns = G.buttons || [];
  const cols = 3, bw = (PW - 16) / cols, bh = 40;
  btns.forEach((b, i) => {
    const x = PX + (i % cols) * (bw + 8);
    const y = y0 + Math.floor(i / cols) * (bh + 8);
    const on = b.enabled !== false;
    ctx.fillStyle = b.primary ? '#7a5a1e' : 'rgba(20,24,40,0.88)';
    rr(ctx, x, y, bw, bh, 9); ctx.fill();
    ctx.strokeStyle = on ? pal.panelEdge : 'rgba(140,130,110,0.4)';
    ctx.lineWidth = b.primary ? 2.2 : 1.4;
    rr(ctx, x, y, bw, bh, 9); ctx.stroke();
    text(ctx, b.label, x + bw / 2, y + bh / 2, 'bold 15px sans-serif',
      on ? pal.ink : 'rgba(200,190,170,0.45)', 'center');
    G.buttonRects.push({ ...b, x, y, w: bw, h: bh });
  });
}

function drawBottom(G, ctx, pal) {
  ctx.fillStyle = 'rgba(12,14,24,0.78)';
  rr(ctx, 24, 646, 1232, 58, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(201,162,77,0.5)'; ctx.lineWidth = 1.2;
  rr(ctx, 24, 646, 1232, 58, 10); ctx.stroke();
  text(ctx, '🎯 ' + G.chapter.objective, 42, 664, 'bold 15px sans-serif', pal.panelEdge);
  text(ctx, G.log[G.log.length - 1] || '', 42, 690, '14px sans-serif', pal.ink);
  text(ctx, 'Click: move / attack · Arrows+Enter: cursor · D: danger zone · U: undo move · H: help · M: sound',
    1238, 690, '12.5px sans-serif', pal.dim, 'right');
}

function drawBanner(G, ctx, pal, t) {
  const age = (t - G.banner.t0) / G.banner.dur;
  const a = age < 0.15 ? age / 0.15 : age > 0.8 ? (1 - age) / 0.2 : 1;
  ctx.globalAlpha = Math.max(0, Math.min(1, a));
  ctx.fillStyle = 'rgba(10,10,18,0.72)';
  ctx.fillRect(0, 300, 1280, 118);
  ctx.fillStyle = pal.panelEdge;
  ctx.fillRect(0, 300, 1280, 2); ctx.fillRect(0, 416, 1280, 2);
  text(ctx, G.banner.title, 640, 344, 'bold 44px Georgia, serif', pal.ink, 'center');
  if (G.banner.sub) text(ctx, G.banner.sub, 640, 386, '17px sans-serif', pal.dim, 'center');
  ctx.globalAlpha = 1;
}

// ---------- screens ----------

function overlay(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(8,8,16,${alpha})`;
  ctx.fillRect(0, 0, 1280, 720);
}

function drawTitle(G, ctx, pal, t) {
  overlay(ctx, 0.55);
  text(ctx, 'ASHEN BANNER', 640, 118, 'bold 84px Georgia, serif', '#f2e8d5', 'center');
  text(ctx, 'a turn-based tactics tale in two chapters', 640, 168,
    'italic 21px Georgia, serif', pal.panelEdge, 'center');
  text(ctx, 'Six of the company against the Ashen warband. Fastest acts first —',
    640, 206, '16px sans-serif', pal.ink, 'center');
  text(ctx, 'read the grid, mind the weapon triangle, and bring everyone home.',
    640, 230, '16px sans-serif', pal.ink, 'center');
  // company roster cards
  const company = G.units.filter((u) => u.side === 'player');
  company.forEach((u, i) => {
    const x = 130 + i * 172, y = 268;
    panel(ctx, pal, x, y, 156, 196, null);
    const ghost = { ...u, acted: false, fade: 1, flash: 0, lunge: 0 };
    drawUnit(ctx, ghost, x + 78, y + 96, 1.5, t, { portrait: true });
    text(ctx, u.name, x + 78, y + 140, 'bold 19px Georgia, serif', pal.ink, 'center');
    text(ctx, CLASSES[u.cls].label, x + 78, y + 163, '13px sans-serif', pal.panelEdge, 'center');
    text(ctx, `${u.weapon} · SPD ${u.spd}`, x + 78, y + 182, '12px sans-serif', pal.dim, 'center');
  });
  G.buttonRects = [{
    id: 'start', x: 490, y: 500, w: 300, h: 58, enabled: true,
  }];
  ctx.fillStyle = '#7a5a1e';
  rr(ctx, 490, 500, 300, 58, 12); ctx.fill();
  ctx.strokeStyle = pal.panelEdge; ctx.lineWidth = 2.4;
  rr(ctx, 490, 500, 300, 58, 12); ctx.stroke();
  text(ctx, '⚔  Begin Chapter 1', 640, 529, 'bold 23px Georgia, serif', '#fff', 'center');
  text(ctx, 'Mouse or keyboard · sound on for steel and spellfire · H for the field manual',
    640, 596, '14px sans-serif', pal.dim, 'center');
}

function drawIntro(G, ctx, pal) {
  overlay(ctx, 0.6);
  panel(ctx, pal, 290, 190, 700, 330, null);
  text(ctx, G.chapter.title, 640, 240, 'bold 34px Georgia, serif', pal.ink, 'center');
  G.chapter.intro.forEach((line, i) =>
    text(ctx, line, 640, 292 + i * 28, '17px sans-serif', pal.ink, 'center'));
  text(ctx, '🎯 ' + G.chapter.objective, 640, 392, 'bold 18px sans-serif', pal.panelEdge, 'center');
  text(ctx, 'If Rowan falls, the company breaks.', 640, 420, '14px sans-serif', pal.dim, 'center');
  G.buttonRects = [{ id: 'begin', x: 490, y: 442, w: 300, h: 54, enabled: true }];
  ctx.fillStyle = '#7a5a1e'; rr(ctx, 490, 442, 300, 54, 12); ctx.fill();
  ctx.strokeStyle = pal.panelEdge; ctx.lineWidth = 2.4; rr(ctx, 490, 442, 300, 54, 12); ctx.stroke();
  text(ctx, 'To battle', 640, 469, 'bold 21px Georgia, serif', '#fff', 'center');
}

function rosterRow(G, ctx, pal, t, y) {
  const company = G.company;
  company.forEach((u, i) => {
    const x = 130 + i * 172;
    panel(ctx, pal, x, y, 156, 190, null);
    const ghost = { ...u, acted: false, fade: u.alive ? 1 : 0.35, flash: 0, lunge: 0 };
    drawUnit(ctx, ghost, x + 78, y + 92, 1.45, t, { portrait: true, still: true });
    text(ctx, u.name, x + 78, y + 134, 'bold 18px Georgia, serif',
      u.alive ? pal.ink : '#8a8074', 'center');
    text(ctx, u.alive ? `${CLASSES[u.cls].label} · Lv ${u.level} · ${u.kills} kills` : 'Fallen',
      x + 78, y + 156, '12.5px sans-serif', u.alive ? pal.panelEdge : '#c0454e', 'center');
    hpBar(ctx, x + 18, y + 168, 120, Math.max(0, u.hp), u.maxHp, 8);
  });
}

function drawClear(G, ctx, pal, t) {
  overlay(ctx, 0.6);
  text(ctx, 'CHAPTER CLEAR', 640, 104, 'bold 52px Georgia, serif', '#f2e8d5', 'center');
  text(ctx, `The ford is ours in ${G.round} rounds. The company rests, mends, and marches on.`,
    640, 148, '17px sans-serif', pal.ink, 'center');
  rosterRow(G, ctx, pal, t, 196);
  G.buttonRects = [{ id: 'next', x: 470, y: 440, w: 340, h: 56, enabled: true }];
  ctx.fillStyle = '#7a5a1e'; rr(ctx, 470, 440, 340, 56, 12); ctx.fill();
  ctx.strokeStyle = pal.panelEdge; ctx.lineWidth = 2.4; rr(ctx, 470, 440, 340, 56, 12); ctx.stroke();
  text(ctx, '⚔  Chapter 2 — Bannerfall Keep', 640, 468, 'bold 20px Georgia, serif', '#fff', 'center');
  text(ctx, 'Survivors recover half their wounds. The fallen stay fallen.',
    640, 530, '14px sans-serif', pal.dim, 'center');
}

function drawEnd(G, ctx, pal, t) {
  const win = G.screen === 'victory';
  overlay(ctx, 0.62);
  text(ctx, win ? 'VICTORY' : 'THE BANNER FALLS', 640, 96,
    'bold 64px Georgia, serif', win ? '#ffd94d' : '#ff8a7a', 'center');
  text(ctx, win
    ? 'Morvain is down and Bannerfall Keep flies the company colors again.'
    : 'The warband keeps the ford. The company will be sung of, briefly.',
    640, 142, '17px sans-serif', pal.ink, 'center');
  const standing = G.company.filter((u) => u.alive).length;
  const kills = G.company.reduce((s, u) => s + u.kills, 0);
  const rank = !win ? '—' : standing === 6 && G.totalRounds <= 14 ? 'S' :
    standing >= 5 ? 'A' : standing >= 4 ? 'B' : 'C';
  text(ctx, `Rank ${rank}   ·   ${G.totalRounds} rounds   ·   ${standing}/6 standing   ·   ${kills} foes felled`,
    640, 182, 'bold 20px sans-serif', pal.panelEdge, 'center');
  rosterRow(G, ctx, pal, t, 224);
  G.buttonRects = [{ id: 'again', x: 490, y: 462, w: 300, h: 56, enabled: true }];
  ctx.fillStyle = '#7a5a1e'; rr(ctx, 490, 462, 300, 56, 12); ctx.fill();
  ctx.strokeStyle = pal.panelEdge; ctx.lineWidth = 2.4; rr(ctx, 490, 462, 300, 56, 12); ctx.stroke();
  text(ctx, '↻  Play again', 640, 490, 'bold 21px Georgia, serif', '#fff', 'center');
}

function drawHelp(G, ctx, pal) {
  overlay(ctx, 0.72);
  panel(ctx, pal, 240, 84, 800, 552, 'Field manual');
  const lines = [
    ['Turn order', 'Every round, all units act fastest-first (see the rail). Gold ring = acting now.'],
    ['Move & strike', 'Click a blue tile to move, then click a red foe to see the forecast; click again to strike.'],
    ['Weapon triangle', 'Sword > axe > lance > sword: +1 damage, +15 hit. Bows slay riders; fire strikes RES.'],
    ['Range', 'Archers shoot 2–3 tiles and cannot counter up close. Mages and clerics reach 1–2.'],
    ['Terrain', 'Forest/hill/fort grant DEF and avoid. Forts and villages heal. Rivers and walls block.'],
    ['Doubling', 'Outspeed a foe by 4+ SPD to strike twice. Crits deal triple damage.'],
    ['Guard & potion', 'Guard: +3 DEF until your next turn. Potion: heal 10 (2 per unit). Both end the turn.'],
    ['Danger zone', 'Press D to paint every tile the warband could hit next round.'],
    ['Undo', 'Press U after moving, before acting, to take the move back.'],
    ['Keys', 'Arrow keys move the cursor, Enter confirms, Esc cancels, Tab inspects, M mutes.'],
  ];
  lines.forEach(([k, v], i) => {
    const y = 140 + i * 44;
    text(ctx, k, 276, y, 'bold 16px Georgia, serif', pal.panelEdge);
    text(ctx, v, 440, y, '14.5px sans-serif', pal.ink);
  });
  text(ctx, 'Press H or click anywhere to close', 640, 606, '13px sans-serif', pal.dim, 'center');
}
