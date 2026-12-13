// Ashen Banner — data: terrain, unit classes, the two chapters.
// Everything the battle rules read lives here so main.js stays about flow.

export const COLS = 12;
export const ROWS = 9;

// cost: movement points to enter (99 = impassable). def/avo: combat bonuses
// for a unit standing there. heal: fraction of max HP restored at turn start.
export const TERRAIN = {
  '.': { name: 'Plain',   cost: 1,  def: 0, avo: 0,  heal: 0 },
  'R': { name: 'Road',    cost: 1,  def: 0, avo: 0,  heal: 0 },
  'F': { name: 'Forest',  cost: 2,  def: 1, avo: 20, heal: 0 },
  'H': { name: 'Hill',    cost: 2,  def: 1, avo: 15, heal: 0, high: true },
  'V': { name: 'Village', cost: 1,  def: 1, avo: 10, heal: 0.2 },
  'T': { name: 'Fort',    cost: 2,  def: 2, avo: 20, heal: 0.25 },
  '=': { name: 'Bridge',  cost: 1,  def: 0, avo: 0,  heal: 0 },
  '~': { name: 'River',   cost: 99, def: 0, avo: 0,  heal: 0 },
  '#': { name: 'Wall',    cost: 99, def: 0, avo: 0,  heal: 0 },
  'G': { name: 'Gate',    cost: 1,  def: 1, avo: 10, heal: 0 },
  'M': { name: 'Crag',    cost: 99, def: 0, avo: 0,  heal: 0 },
};

// Weapon triangle: sword beats axe, axe beats lance, lance beats sword.
// Bow and fire stand outside it; staves heal instead of striking.
export const TRIANGLE = { sword: 'axe', axe: 'lance', lance: 'sword' };

export const CLASSES = {
  captain: { label: 'Captain', weapon: 'sword', range: [1, 1], move: 5, desc: 'Banner-lord of the company. If Rowan falls, all is lost.' },
  lancer:  { label: 'Lancer',  weapon: 'lance', range: [1, 1], move: 5, desc: 'A wall of ash-wood and iron. Lances break swords.' },
  archer:  { label: 'Archer',  weapon: 'bow',   range: [2, 3], move: 5, desc: 'Longbow, longer patience. Bows ruin riders. Cannot counter up close.' },
  mage:    { label: 'Mage',    weapon: 'fire',  range: [1, 2], move: 5, desc: 'Ember magic that melts armor — it strikes resistance, not defense.' },
  cleric:  { label: 'Cleric',  weapon: 'staff', range: [1, 2], move: 5, desc: 'Mends wounds from two tiles away. Cannot fight back.' },
  rider:   { label: 'Rider',   weapon: 'sword', range: [1, 1], move: 7, desc: 'Seven tiles of thunder. Bows are its bane.' },
  brigand: { label: 'Brigand', weapon: 'axe',   range: [1, 1], move: 5, desc: 'An axe for hire. Axes split lances.' },
  soldier: { label: 'Soldier', weapon: 'lance', range: [1, 1], move: 5, desc: 'Keep infantry, drilled and dour.' },
  knight:  { label: 'Knight',  weapon: 'lance', range: [1, 1], move: 4, desc: 'Plate from helm to heel. Slow, and hard to move.' },
  warlord: { label: 'Warlord', weapon: 'axe',   range: [1, 1], move: 5, desc: 'Morvain the Ashen, who burned the ford villages.' },
};

// The company: six souls against the Ashen warband.
export const COMPANY = [
  { name: 'Rowan', cls: 'captain', hp: 30, atk: 11, def: 6, res: 4, spd: 8,  skl: 10, leader: true,  hair: '#7a3b1e' },
  { name: 'Bram',  cls: 'lancer',  hp: 31, atk: 11, def: 8, res: 3, spd: 6,  skl: 8,  hair: '#2e2a26' },
  { name: 'Wren',  cls: 'archer',  hp: 22, atk: 11, def: 4, res: 5, spd: 10, skl: 12, hair: '#c98a2d' },
  { name: 'Ilsa',  cls: 'mage',    hp: 21, atk: 13, def: 3, res: 8, spd: 7,  skl: 9,  hair: '#5b3a8e' },
  { name: 'Mira',  cls: 'cleric',  hp: 22, atk: 12, def: 4, res: 9, spd: 9,  skl: 8,  hair: '#e8e2d4' },
  { name: 'Kael',  cls: 'rider',   hp: 27, atk: 11, def: 5, res: 4, spd: 11, skl: 9,  hair: '#1d3a5f' },
];

export const CHAPTERS = [
  {
    title: 'Chapter 1 — The Ashen Ford',
    objective: 'Rout the warband: defeat every enemy',
    palette: 'dawn',
    intro: [
      'Morvain\'s warband burned the ford villages at first light.',
      'Rowan\'s company holds the west bank. Cross the bridge,',
      'use the forests and hills, and rout them before noon.',
    ],
    map: [
      '..FF..~~.H..',
      '.F....~~..F.',
      '...H..~~....',
      '..F...~~.FF.',
      'RRRRRR==RRRT',
      '..F...~~..F.',
      '....H.~~....',
      '.V....~~.H..',
      '..FF..~~....',
    ],
    deploy: [[1, 4], [1, 3], [0, 5], [0, 3], [1, 5], [2, 6]],
    enemies: [
      { name: 'Hask',  cls: 'brigand', hp: 24, atk: 9, def: 4, res: 2, spd: 6, skl: 7,  x: 8,  y: 3 },
      { name: 'Torv',  cls: 'brigand', hp: 24, atk: 9, def: 4, res: 2, spd: 5, skl: 7,  x: 8,  y: 5 },
      { name: 'Pell',  cls: 'soldier', hp: 25, atk: 8,  def: 6, res: 3, spd: 5, skl: 8,  x: 7,  y: 4 },
      { name: 'Sable', cls: 'archer',  hp: 19, atk: 8,  def: 3, res: 4, spd: 8, skl: 10, x: 10, y: 2 },
      { name: 'Ember', cls: 'mage',    hp: 18, atk: 10, def: 2, res: 7, spd: 6, skl: 8,  x: 10, y: 6 },
      { name: 'Rusk',  cls: 'rider',   hp: 23, atk: 8,  def: 5, res: 3, spd: 10, skl: 8, x: 9,  y: 7 },
      { name: 'Vex',   cls: 'warlord', hp: 30, atk: 11, def: 6, res: 5, spd: 7, skl: 10, x: 11, y: 4, boss: true, guard: true },
    ],
  },
  {
    title: 'Chapter 2 — Bannerfall Keep',
    objective: 'Defeat Warlord Morvain',
    palette: 'dusk',
    intro: [
      'The warband falls back to Bannerfall Keep at dusk.',
      'Break the gate, storm the courtyard, and bring Morvain',
      'down. Riders may answer his horn — watch the gate.',
    ],
    map: [
      'MM..F...#TTT',
      '....F...#.T.',
      '..H.....#...',
      '.....FF.G.F.',
      '.V...RRRRR..',
      '.....FF.#...',
      '..H.....#.F.',
      '....F...#...',
      '..FF....#T..',
    ],
    deploy: [[1, 4], [1, 3], [0, 5], [0, 3], [1, 5], [2, 6]],
    enemies: [
      { name: 'Odo',    cls: 'knight',  hp: 30, atk: 9, def: 9, res: 4, spd: 4, skl: 8,  x: 8,  y: 4 },
      { name: 'Garrick', cls: 'soldier', hp: 26, atk: 9, def: 7, res: 3, spd: 6, skl: 8,  x: 9,  y: 3 },
      { name: 'Hilde',  cls: 'brigand', hp: 26, atk: 10, def: 5, res: 2, spd: 7, skl: 8,  x: 9,  y: 5 },
      { name: 'Sable',  cls: 'archer',  hp: 20, atk: 9, def: 3, res: 4, spd: 9, skl: 11, x: 10, y: 2 },
      { name: 'Ember',  cls: 'mage',    hp: 19, atk: 11, def: 2, res: 8, spd: 7, skl: 9,  x: 10, y: 6 },
      { name: 'Sister Ash', cls: 'cleric', hp: 20, atk: 11, def: 3, res: 9, spd: 8, skl: 8, x: 11, y: 6 },
      { name: 'Morvain', cls: 'warlord', hp: 38, atk: 13, def: 8, res: 7, spd: 8, skl: 12, x: 11, y: 1, boss: true, guard: true },
    ],
    reinforcements: {
      round: 3,
      note: 'A horn sounds — enemy riders at the gate!',
      units: [
        { name: 'Rusk', cls: 'rider', hp: 24, atk: 9, def: 5, res: 3, spd: 10, skl: 8, x: 8, y: 4 },
        { name: 'Yara', cls: 'rider', hp: 24, atk: 9, def: 5, res: 3, spd: 11, skl: 9, x: 8, y: 3 },
      ],
    },
  },
];
