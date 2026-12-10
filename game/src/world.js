// Building the pass: nine connected regions from one seed.
// Each region is its own ASCII room with a theme, a danger, and gear that
// answers a later danger — so what you carry is a route-planning decision.

import { Rng, hashSeed } from './rng.js';
import { REGION_NAMES, ENEMIES } from './data.js';

export const W = 44;
export const H = 19;

// Which gear each region offers, and which beasts hold it.
// The offer always answers a danger one or two regions further up,
// but with three carry slots you cannot take every answer with you.
const PLAN = [
  { floor: ',', deco: 'T', decoN: 26, foes: ['raven'], gear: ['poultice'] },
  { floor: '.', deco: 'T', decoN: 10, foes: ['wolf'], gear: ['lantern', 'bell'] },
  { floor: '.', deco: '^', decoN: 9, foes: ['goat', 'wolf'], gear: ['maul', 'cloak'] },
  { floor: '*', deco: '^', decoN: 6, foes: ['goat', 'archer'], gear: ['crampons', 'poultice'] },
  { floor: '.', deco: '%', decoN: 34, foes: ['wolf', 'wolf', 'raven'], gear: ['salt', 'lantern'] },
  { floor: '.', deco: '^', decoN: 8, foes: ['archer', 'goat'], gear: ['rope', 'maul'] },
  { floor: '.', deco: '#', decoN: 22, foes: ['wraith', 'wraith', 'archer'], gear: ['bell', 'salt'] },
  { floor: '.', deco: '^', decoN: 10, foes: ['wolf', 'wolf', 'troll'], gear: ['poultice', 'cloak'] },
  { floor: '.', deco: '^', decoN: 8, foes: ['troll', 'wraith'], gear: ['poultice'] },
];

function blank(floor) {
  const g = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) row.push(x === 0 || y === 0 || x === W - 1 || y === H - 1 ? '#' : floor);
    g.push(row);
  }
  return g;
}

function scatter(rng, g, ch, n, keepClear) {
  let placed = 0, guard = 0;
  while (placed < n && guard++ < n * 30) {
    const x = rng.int(1, W - 2), y = rng.int(1, H - 2);
    if (keepClear.has(x + ',' + y)) continue;
    if (g[y][x] === '#' || g[y][x] === '>' || g[y][x] === '<') continue;
    g[y][x] = ch; placed++;
  }
}

// Carve a guaranteed walkable spine from the back gate to the onward gate,
// so the pass is always crossable — the question is only what it costs you.
function carveSpine(rng, g, floor) {
  const clear = new Set();
  let x = 1, y = Math.floor(H / 2);
  while (x < W - 2) {
    for (let dy = -1; dy <= 1; dy++) {
      const yy = y + dy;
      if (yy > 0 && yy < H - 1) { g[yy][x] = floor; clear.add(x + ',' + yy); }
    }
    if (rng.chance(0.35)) y = Math.max(2, Math.min(H - 3, y + rng.pick([-1, 1])));
    x++;
  }
  return clear;
}

function freeTiles(rng, g, taken) {
  const out = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const ch = g[y][x];
    if (ch === '#' || ch === 'T' || ch === '^' || ch === ' ' || ch === '>' || ch === '<') continue;
    if (!taken.has(x + ',' + y)) out.push({ x, y });
  }
  return rng.shuffle(out);
}

function makeRegion(seed, index, questKind) {
  const rng = new Rng(hashSeed(`${seed}:region:${index}`));
  const plan = PLAN[index];
  const g = blank(plan.floor);
  const spine = carveSpine(rng, g, plan.floor);
  scatter(rng, g, plan.deco, plan.decoN, spine);
  // ground texture so no region reads as an empty room: needle drifts,
  // scree fans and ice patches the eye can navigate by
  scatter(rng, g, index % 3 === 0 ? ',' : index % 3 === 1 ? ':' : '*', 55, spine);
  scatter(rng, g, 'T', index < 3 ? 14 : 5, spine);

  if (index === 3) { // Frozen Tarn: a lake of black ice with a meltwater seam
    for (let y = 3; y < H - 3; y++) for (let x = 12; x < W - 10; x++)
      if (!spine.has(x + ',' + y) || rng.chance(0.5)) g[y][x] = '*';
    for (let y = 2; y < H - 2; y++) if (rng.chance(0.8)) g[y][24] = '~';
  }
  if (index === 5) { // Broken Causeway: a chasm with one plank bridge
    const bridgeY = rng.int(4, H - 5);
    for (let y = 1; y < H - 1; y++) for (let x = 20; x <= 23; x++) g[y][x] = ' ';
    for (let x = 20; x <= 23; x++) g[bridgeY][x] = '=';
    g[bridgeY][19] = '.'; g[bridgeY][24] = '.';
  }
  if (index === 6) { // Wraith Gallery: broken walls the wraiths ignore
    for (let x = 8; x < W - 6; x += 7)
      for (let y = 2; y < H - 2; y++) if (rng.chance(0.75)) g[y][x] = '#';
  }
  if (index === 7) { // Howling Saddle: fire vents on a venting cycle
    scatter(rng, g, '!', 7, spine);
  }
  if (index === 1) { // the shrine that holds the true clue
    for (let y = 3; y <= 5; y++) for (let x = 20; x <= 24; x++) g[y][x] = y === 5 && x === 22 ? '+' : '#';
    g[4][22] = '+';
  }

  const midY = Math.floor(H / 2);
  if (index > 0) g[midY][0] = '<';
  if (index < 8) g[midY][W - 1] = '>';
  if (index === 0) g[midY][0] = '<'; // the way home, once the quest is done

  const taken = new Set([`1,${midY}`, `${W - 2},${midY}`]);
  const spots = freeTiles(rng, g, taken);
  const items = plan.gear.map((id, i) => ({ id, x: spots[i].x, y: spots[i].y }));
  plan.gear.forEach((_, i) => taken.add(spots[i].x + ',' + spots[i].y));
  const foes = plan.foes.map((kind, i) => {
    const s = spots[plan.gear.length + i + 2] || spots[spots.length - 1 - i];
    return { kind, x: s.x, y: s.y, hp: ENEMIES[kind].hp, homeX: s.x, homeY: s.y, stun: 0, blind: 0, stole: false };
  });

  let objective = null;
  if (index === 8) {
    const ox = W - 6, oy = midY;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) g[oy + dy][ox + dx] = '.';
    if (questKind === 'beast') {
      foes.push({ kind: 'beast', x: ox, y: oy, hp: ENEMIES.beast.hp, homeX: ox, homeY: oy, stun: 0, blind: 0, stole: false });
    } else {
      g[oy][ox] = '&';
      objective = { x: ox, y: oy };
    }
  }
  return {
    index, name: REGION_NAMES[index], grid: g, items, foes, objective,
    visited: index === 0, stormed: false,
  };
}

// The pass on the way back: the mountain answers what you did up there.
export function stormRegion(region, seed) {
  if (region.stormed) return;
  region.stormed = true;
  const rng = new Rng(hashSeed(`${seed}:storm:${region.index}`));
  const g = region.grid;
  const midY = Math.floor(H / 2);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const ch = g[y][x];
    if (region.index === 3 && ch === '*') g[y][x] = rng.chance(0.45) ? '~' : '*'; // tarn cracks
    if (region.index === 5 && ch === '=') g[y][x] = ' ';                        // bridge is gone
    if (region.index === 5 && (x === 20 || x === 23) && ch === ' ') g[y][x] = '*'; // ice lips
    if (region.index === 4 && ch === '.') g[y][x] = rng.chance(0.3) ? '%' : '.';   // thorns spread
    if (region.index === 2 && ch === '.') g[y][x] = ':';                           // scree slides
    if (region.index === 7 && ch === '.') g[y][x] = rng.chance(0.25) ? '!' : '.';  // vents wake
    if (region.index === 1 && ch === '.') g[y][x] = rng.chance(0.2) ? '*' : '.';   // shrine ices
  }
  if (region.index === 5) { // bridge gone, but a treacherous ice shelf spans the chasm
    for (let x = 20; x <= 23; x++) g[midY + 2][x] = '*';
    g[midY + 2][19] = '.'; g[midY + 2][24] = '.';
  }
  if (region.index === 2) { // avalanche: boulders choke the spine, a gap remains
    for (let y = 2; y < H - 2; y++) if (y !== midY + 3) g[y][22] = '^';
    g[midY + 3][22] = ':';
  }
  // Night falls: a wraith or wolf now hunts every region you re-enter.
  const kind = region.index % 2 === 0 ? 'wolf' : 'wraith';
  region.foes.push({
    kind, x: W - 4, y: rng.int(3, H - 4), hp: ENEMIES[kind].hp,
    homeX: W - 4, homeY: midY, stun: 0, blind: 0, stole: false, night: true,
  });
}

export function buildPass(seed) {
  const rng = new Rng(hashSeed(`${seed}:quest`));
  const questKind = rng.pick(['relic', 'curse', 'beast']);
  const regions = [];
  for (let i = 0; i < 9; i++) regions.push(makeRegion(seed, i, questKind));
  // The true clue: it names the quest's weakness and the gear that answers it.
  const clueByQuest = {
    relic: 'CLUE (always true): "The Relic is heavy — the cracked tarn will not hold you and it both. Cross on crampons, or by the shrine-side shallows."',
    curse: 'CLUE (always true): "The curse hates iron song. Carry the Iron Bell or Salt to the Vault, or its ward will turn you at the door."',
    beast: 'CLUE (always true): "The Beast will not cross salt, and it charges in straight lines. Stand off its line; let the mountain hit it."',
  };
  return { questKind, regions, clue: clueByQuest[questKind] };
}
