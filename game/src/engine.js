// Turn engine. The heart of the game is the telegraph: every beast shows
// what it will do next turn (red tiles + an intent line), and your move,
// shove, stone, brace or gear answers it. Ordinary fights are puzzles.

import { buildPass, stormRegion, W, H } from './world.js';
import { ENEMIES, GEAR, QUESTS, TERRAIN } from './data.js';

export function createGame(seed) {
  const pass = buildPass(seed);
  const game = {
    seed, questKind: pass.questKind, clue: pass.clue, regions: pass.regions,
    region: 0, x: 2, y: Math.floor(H / 2),
    hp: 14, maxHp: 14, stamina: 5, maxStamina: 5, stones: 3,
    gear: [], turn: 0, phase: 'climb', // climb -> return -> won | dead
    log: [], kills: 0, clueRead: false, swapFor: null, braced: false,
    saltTurns: 0, cause: '', score: 0,
  };
  say(game, `Seed ${seed}. ${QUESTS[game.questKind].title}.`);
  say(game, 'Cross nine regions. Read the shrine clue in region 2. Come back alive.');
  refreshIntents(game);
  return game;
}

export const here = (g) => g.regions[g.region];
export const has = (g, id) => g.gear.includes(id);
export function say(g, text) { g.log.push(text); if (g.log.length > 40) g.log.shift(); }
const dist = (ax, ay, bx, by) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
const foeAt = (g, x, y) => here(g).foes.find((f) => f.hp > 0 && f.x === x && f.y === y);
const tileAt = (g, x, y) => (x < 0 || y < 0 || x >= W || y >= H ? '#' : here(g).grid[y][x]);

function solidFor(g, ch, isWraith = false) {
  if (isWraith) return false; // wraiths drift through everything
  const t = TERRAIN[ch];
  return !!(t && (t.solid || t.chasm));
}

// What each beast will do on its turn, shown to the player before they act.
export function intentOf(g, f) {
  if (f.hp <= 0) return { kind: 'dead', tiles: [], text: '' };
  if (f.stun > 0) return { kind: 'stunned', tiles: [], text: 'stunned — it will not act' };
  if (f.blind > 0) return { kind: 'blinded', tiles: [], text: 'blinded — it will blunder' };
  const dx = Math.sign(g.x - f.x), dy = Math.sign(g.y - f.y);
  const d = dist(f.x, f.y, g.x, g.y);
  if ((f.kind === 'goat' || f.kind === 'beast') && (f.x === g.x || f.y === g.y) && d <= 7 && d > 1) {
    const tiles = [];
    let x = f.x, y = f.y;
    for (let i = 0; i < d; i++) { x += dx; y += dy; tiles.push({ x, y }); }
    return { kind: 'charge', tiles, dx, dy, text: `CHARGES ${dirName(dx, dy)} — step off, shove, or stone it` };
  }
  if (f.kind === 'troll' && d <= 2) {
    const tiles = [];
    for (let yy = f.y - 1; yy <= f.y + 1; yy++) for (let xx = f.x - 1; xx <= f.x + 1; xx++)
      if (xx !== f.x || yy !== f.y) tiles.push({ x: xx, y: yy });
    return { kind: 'slam', tiles, text: 'SLAMS every red tile — be somewhere else, or brace' };
  }
  if (f.kind === 'archer' && d <= 6 && clearLine(g, f.x, f.y, g.x, g.y)) {
    return { kind: 'shoot', tiles: [{ x: g.x, y: g.y }], text: 'arrow coming — break the line or close in' };
  }
  if (f.kind === 'wolf') {
    const pack = here(g).foes.some((o) => o !== f && o.kind === 'wolf' && o.hp > 0 && dist(o.x, o.y, g.x, g.y) <= 1);
    return { kind: 'stalk', tiles: [], text: pack ? 'flanking you — bite +2' : 'circling for a flank' };
  }
  if (f.kind === 'wraith') return { kind: 'drift', tiles: [], text: has(g, 'lantern') ? 'solid in lantern-light — strike it' : 'untouchable: bell, salt, or run' };
  if (f.kind === 'raven') return { kind: 'steal', tiles: [], text: f.stole ? 'fleeing with your gear — stone it down' : 'eyeing your stones — it steals, then flees' };
  return { kind: 'hunt', tiles: [], text: 'coming for you' };
}

function dirName(dx, dy) {
  return dy < 0 ? 'NORTH' : dy > 0 ? 'SOUTH' : dx < 0 ? 'WEST' : 'EAST';
}

function clearLine(g, x0, y0, x1, y1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 1; i < steps; i++) {
    const x = Math.round(x0 + (x1 - x0) * i / steps);
    const y = Math.round(y0 + (y1 - y0) * i / steps);
    if (solidFor(g, tileAt(g, x, y))) return false;
  }
  return true;
}

export function refreshIntents(g) {
  for (const f of here(g).foes) f.intent = intentOf(g, f);
}

export function dangerTiles(g) {
  const set = new Map();
  for (const f of here(g).foes) if (f.intent) for (const t of f.intent.tiles) set.set(t.x + ',' + t.y, f);
  return set;
}

function hurt(g, amount, why) {
  if (g.braced) amount = Math.ceil(amount / 2);
  g.hp -= amount;
  say(g, `${why} (-${amount} HP)`);
  if (g.hp <= 0) {
    g.hp = 0; g.phase = 'dead'; g.cause = why;
    say(g, 'The mountain keeps you. Death ends the run.');
  }
}

function damageFoe(g, f, amount, why) {
  f.hp -= amount;
  say(g, `${why} ${ENEMIES[f.kind].name} (-${amount})${f.hp <= 0 ? ' — it falls!' : ` [${f.hp} HP left]`}`);
  if (f.hp <= 0) {
    g.kills++;
    if (f.kind === 'raven' && f.stole) { g.stones++; say(g, 'You recover your stolen stone.'); }
    if (f.kind === 'beast') completeQuest(g);
  }
}

function completeQuest(g) {
  if (g.phase !== 'climb') return;
  g.phase = 'return';
  say(g, QUESTS[g.questKind].done);
  say(g, 'THE PASS HAS CHANGED: night, storm, risen water. Get back to region 1 and out (<).');
  for (const r of g.regions) stormRegion(r, g.seed);
}

// One player action = one turn. Actions: {move:[dx,dy]}, {shove:[dx,dy]},
// 'brace', 'wait', 'throw', 'pickup', {use:slotIndex}, {swap:slotIndex}
export function act(g, action) {
  if (g.phase === 'dead' || g.phase === 'won') return false;
  if (g.swapFor) {
    if (action && typeof action.swap === 'number') {
      const dropped = g.gear[action.swap];
      g.gear[action.swap] = g.swapFor.id;
      here(g).items = here(g).items.filter((i) => i !== g.swapFor);
      here(g).items.push({ id: dropped, x: g.x, y: g.y });
      say(g, `You leave the ${GEAR[dropped].name} and take the ${GEAR[g.swapFor.id].name}. Three slots. Choose well.`);
      g.swapFor = null;
      return endTurn(g);
    }
    g.swapFor = null; say(g, 'You keep what you carry.');
    return false;
  }
  let acted = false;
  if (action && action.move) acted = tryMove(g, action.move[0], action.move[1], false);
  else if (action && action.shove) acted = tryMove(g, action.shove[0], action.shove[1], true);
  else if (action === 'brace') {
    g.braced = true; g.stamina = Math.min(g.maxStamina, g.stamina + 2);
    say(g, 'You brace behind your pack. Next hit halved, +2 stamina.');
    acted = true;
  } else if (action === 'wait') { say(g, 'You watch, and let the mountain move first.'); acted = true; }
  else if (action === 'throw') acted = throwStone(g);
  else if (action === 'pickup') acted = pickup(g);
  else if (action && typeof action.use === 'number') acted = useGear(g, action.use);
  if (!acted) return false;
  return endTurn(g);
}

function tryMove(g, dx, dy, shove) {
  const nx = g.x + dx, ny = g.y + dy;
  const f = foeAt(g, nx, ny);
  if (f) {
    if (shove) {
      if (g.stamina < 1) { say(g, 'No stamina to shove. Brace (Space) to recover.'); return false; }
      g.stamina--;
      let px = f.x, py = f.y, slid = 0;
      for (let i = 0; i < 2; i++) {
        const tx = px + dx, ty = py + dy, ch = tileAt(g, tx, ty);
        if (solidFor(g, ch, f.kind === 'wraith') && ch !== ' ') break;
        px = tx; py = ty; slid++;
        if (ch === ' ') break;
      }
      f.x = px; f.y = py;
      const landed = tileAt(g, px, py);
      say(g, `You shove the ${ENEMIES[f.kind].name} ${slid} tile${slid === 1 ? '' : 's'}.`);
      if (landed === ' ') damageFoe(g, f, 99, 'Into the drop goes the');
      else if (landed === '%') damageFoe(g, f, 3, 'Thorns tear the');
      else if (landed === '!') damageFoe(g, f, 3, 'The vent scorches the');
      else if (landed === '~') { f.stun = 1; damageFoe(g, f, 1, 'Half-drowned, the'); }
      else if (slid === 0) damageFoe(g, f, 2, 'Pinned to the rock, the');
      f.intent = intentOf(g, f);
      return true;
    }
    if (f.kind === 'wraith' && !has(g, 'lantern')) {
      say(g, 'Your blow passes through the wraith. You need lantern-light, a bell, or salt.');
      return true; // a wasted turn is the lesson
    }
    let dmg = 2 + (has(g, 'crampons') ? 1 : 0) + (has(g, 'maul') ? 1 : 0);
    if (f.intent && f.intent.kind === 'charge') { dmg += 1; f.stun = 1; say(g, 'You meet the charge head-on and stagger it!'); }
    damageFoe(g, f, dmg, 'You strike the');
    return true;
  }
  const ch = tileAt(g, nx, ny);
  if (ch === '^' && has(g, 'maul')) {
    here(g).grid[ny][nx] = ':';
    say(g, 'The maul splits the cracked boulder. A way opens.');
    return true;
  }
  if (ch === ' ' && !has(g, 'rope')) {
    say(g, 'The drop. Cross by the plank bridge (=), or carry Rope & Pitons.');
    return false;
  }
  if (solidFor(g, ch) && ch !== ' ') {
    say(g, ch === '^' ? 'Cracked boulder. A Quarry Maul would split it.' : 'Mountain. No way through.');
    return false;
  }
  g.x = nx; g.y = ny;
  enterTile(g, dx, dy);
  return true;
}

function enterTile(g, dx, dy) {
  let ch = tileAt(g, g.x, g.y);
  if (ch === '*' && !has(g, 'crampons')) {
    // black ice: you slide until something stops you — plan the line first
    let slid = 0;
    while (tileAt(g, g.x, g.y) === '*' && slid < 8) {
      const nx = g.x + dx, ny = g.y + dy;
      if (solidFor(g, tileAt(g, nx, ny)) || foeAt(g, nx, ny)) break;
      g.x = nx; g.y = ny; slid++;
    }
    if (slid) say(g, `Black ice! You slide ${slid} more tile${slid === 1 ? '' : 's'}. Crampons would hold you.`);
    ch = tileAt(g, g.x, g.y);
  }
  if (ch === '%' && !has(g, 'cloak')) {
    if (has(g, 'lantern')) { here(g).grid[g.y][g.x] = '.'; say(g, 'Lantern-fire eats the thorn scrub away.'); }
    else hurt(g, 1, 'Thorns rake you');
  }
  if (ch === ':' && !has(g, 'cloak')) say(g, 'Scree rattles underfoot — everything here knows where you are.');
  if (ch === '~') {
    g.stamina = Math.max(0, g.stamina - 1);
    say(g, 'Meltwater to the knees. -1 stamina.');
    if (g.phase === 'return' && g.questKind === 'relic' && !has(g, 'crampons'))
      hurt(g, 1, 'The heavy Relic drags you under');
  }
  if (ch === '!' && g.turn % 3 === 2 && !has(g, 'cloak')) hurt(g, 3, 'The fire vent erupts under you');
  if (ch === '+' && !g.clueRead) {
    g.clueRead = true;
    say(g, g.clue);
  }
  if (ch === '&') reachObjective(g);
  if (ch === '>' && g.region < 8) travel(g, g.region + 1, 1);
  else if (ch === '<') {
    if (g.region === 0) {
      if (g.phase === 'return') {
        g.phase = 'won';
        g.score = g.hp * 10 + g.kills * 15 + g.gear.length * 5 + Math.max(0, 400 - g.turn);
        say(g, 'You come down out of the pass alive. The mountain lets you go — this time.');
      } else say(g, 'The valley road. Not yet — the quest is up the pass, not down it.');
    } else travel(g, g.region - 1, W - 2);
  }
  const item = here(g).items.find((i) => i.x === g.x && i.y === g.y);
  if (item) say(g, `Here: ${GEAR[item.id].name} — ${GEAR[item.id].blurb} Press G to take${g.gear.length >= 3 ? ' (you must leave something)' : ''}.`);
}

function travel(g, region, entryX) {
  g.region = region;
  here(g).visited = true;
  g.x = entryX; g.y = Math.floor(H / 2);
  say(g, `Region ${region + 1}/9: ${here(g).name}${g.phase === 'return' ? ' — changed by the storm' : ''}.`);
}

function reachObjective(g) {
  if (g.questKind === 'curse' && !has(g, 'bell') && !has(g, 'salt')) {
    say(g, 'The curse-ward turns you at the bell. The clue was true: bring the Iron Bell or Salt.');
    g.x -= 1;
    return;
  }
  say(g, g.questKind === 'relic' ? 'You lift the Sun Relic. It is heavier than gold has any right to be.' : 'You ring the cursed bell. It cracks like ice on a lake.');
  here(g).grid[g.y][g.x] = '.';
  completeQuest(g);
}

function throwStone(g) {
  if (g.stones <= 0) { say(g, 'No stones left. The ravens have them all.'); return false; }
  const foes = here(g).foes.filter((f) => f.hp > 0 && dist(f.x, f.y, g.x, g.y) <= 6 && clearLine(g, g.x, g.y, f.x, f.y))
    .sort((a, b) => dist(a.x, a.y, g.x, g.y) - dist(b.x, b.y, g.x, g.y));
  if (!foes.length) { say(g, 'No beast in stone-range with a clear line.'); return false; }
  g.stones--;
  const f = foes[0];
  if (f.intent && f.intent.kind === 'charge') { f.stun = 1; say(g, 'Stone to the brow — the charge dies before it starts!'); }
  damageFoe(g, f, 2, 'Your stone cracks the');
  return true;
}

function pickup(g) {
  const item = here(g).items.find((i) => i.x === g.x && i.y === g.y);
  if (!item) { say(g, 'Nothing here to take. Gear shows as ) on the map.'); return false; }
  if (g.gear.length < 3) {
    g.gear.push(item.id);
    here(g).items = here(g).items.filter((i) => i !== item);
    say(g, `Taken: ${GEAR[item.id].name}. ${GEAR[item.id].use}`);
    return true;
  }
  g.swapFor = item;
  say(g, `Pack full (3/3). Press 1-3 to leave that gear for the ${GEAR[item.id].name}, or Esc to keep yours.`);
  return false; // choosing is free; the swap itself costs the turn
}

function useGear(g, slot) {
  const id = g.gear[slot];
  if (!id) { say(g, `Slot ${slot + 1} is empty.`); return false; }
  const cost = id === 'lantern' ? 2 : id === 'poultice' ? 0 : 1;
  if (g.stamina < cost) { say(g, `Too winded: ${GEAR[id].name} needs ${cost} stamina. Brace (Space).`); return false; }
  if (id === 'poultice') {
    if (g.hp >= g.maxHp) { say(g, 'You are unhurt. Save the poultice.'); return false; }
    g.hp = Math.min(g.maxHp, g.hp + 6);
    g.gear.splice(slot, 1);
    say(g, `Poultice applied. +6 HP, and a slot frees up.`);
    return true;
  }
  if (id === 'crampons' || id === 'maul' || id === 'cloak') {
    say(g, `${GEAR[id].name}: ${GEAR[id].use}`);
    return false;
  }
  g.stamina -= cost;
  if (id === 'lantern') {
    let n = 0;
    for (const f of here(g).foes) if (f.hp > 0 && dist(f.x, f.y, g.x, g.y) <= 5) { f.blind = 2; n++; }
    say(g, `Lantern flash! ${n} beast${n === 1 ? '' : 's'} blinded for 2 turns.`);
  } else if (id === 'bell') {
    let n = 0;
    for (const f of here(g).foes) if (f.hp > 0 && f.kind === 'wraith' && dist(f.x, f.y, g.x, g.y) <= 6) { f.stun = 2; n++; }
    say(g, `The iron bell tolls. ${n} wraith${n === 1 ? '' : 's'} stunned — but every wolf heard that.`);
  } else if (id === 'salt') {
    g.saltTurns = 4;
    say(g, 'Salt scattered. For 4 turns no beast will close within 2 tiles of you.');
  } else if (id === 'rope') {
    const foes = here(g).foes.filter((f) => f.hp > 0 && dist(f.x, f.y, g.x, g.y) <= 5)
      .sort((a, b) => dist(a.x, a.y, g.x, g.y) - dist(b.x, b.y, g.x, g.y));
    if (!foes.length) { g.stamina += cost; say(g, 'Nothing in rope-range to pull.'); return false; }
    const f = foes[0];
    f.x = g.x + Math.sign(f.x - g.x); f.y = g.y + Math.sign(f.y - g.y);
    f.stun = 1;
    say(g, `Rope round the ${ENEMIES[f.kind].name} — dragged beside you, stunned. Finish it or shove it somewhere worse.`);
  }
  return true;
}

function endTurn(g) {
  g.turn++;
  if (g.phase === 'dead' || g.phase === 'won') { refreshIntents(g); return true; }
  for (const f of [...here(g).foes]) {
    if (f.hp <= 0 || g.phase === 'dead') continue;
    foeTurn(g, f);
  }
  if (g.saltTurns > 0) g.saltTurns--;
  g.braced = false;
  g.stamina = Math.min(g.maxStamina, g.stamina + (g.turn % 2 === 0 ? 1 : 0));
  refreshIntents(g);
  return true;
}

function stepToward(g, f, tx, ty) {
  const options = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nx = f.x + dx, ny = f.y + dy, ch = tileAt(g, nx, ny);
    if (solidFor(g, ch, f.kind === 'wraith')) continue;
    if (foeAt(g, nx, ny) || (nx === g.x && ny === g.y)) continue;
    if (g.saltTurns > 0 && dist(nx, ny, g.x, g.y) < 2 && f.kind !== 'wraith') continue;
    options.push({ x: nx, y: ny, d: dist(nx, ny, tx, ty) });
  }
  options.sort((a, b) => a.d - b.d);
  if (options.length && options[0].d < dist(f.x, f.y, tx, ty)) { f.x = options[0].x; f.y = options[0].y; }
}

function foeTurn(g, f) {
  if (f.stun > 0) { f.stun--; return; }
  if (f.blind > 0) {
    f.blind--;
    stepToward(g, f, f.homeX, f.homeY);
    return;
  }
  const intent = f.intent || intentOf(g, f);
  const d = dist(f.x, f.y, g.x, g.y);
  if (intent.kind === 'charge') {
    let x = f.x, y = f.y;
    for (let i = 0; i < 7; i++) {
      const nx = x + intent.dx, ny = y + intent.dy;
      if (nx === g.x && ny === g.y) {
        if (g.saltTurns > 0 && f.kind === 'beast') { say(g, 'The Beast skids to a halt at your salt line!'); break; }
        f.x = x; f.y = y;
        hurt(g, ENEMIES[f.kind].dmg + 1, `The ${ENEMIES[f.kind].name} charges into you`);
        return;
      }
      if (solidFor(g, tileAt(g, nx, ny))) {
        f.x = x; f.y = y; f.stun = 1;
        damageFoe(g, f, 3, 'It crashes into the mountain, the');
        return;
      }
      const other = foeAt(g, nx, ny);
      if (other && other !== f) {
        f.x = x; f.y = y;
        damageFoe(g, other, 3, 'The charge ploughs into the');
        return;
      }
      x = nx; y = ny;
    }
    f.x = x; f.y = y;
    say(g, `The ${ENEMIES[f.kind].name} charges past where you stood.`);
    return;
  }
  if (intent.kind === 'slam') {
    if (d <= 1) hurt(g, ENEMIES.troll.dmg, 'The troll slam lands');
    else say(g, 'The troll slams empty stone. The whole saddle rings.');
    return;
  }
  if (intent.kind === 'shoot') {
    if (clearLine(g, f.x, f.y, g.x, g.y) && d <= 6) hurt(g, ENEMIES.archer.dmg, 'An arrow finds you');
    else stepToward(g, f, g.x, g.y);
    return;
  }
  if (f.kind === 'raven') {
    if (d <= 1 && !f.stole && g.stones > 0) {
      g.stones--; f.stole = true;
      say(g, 'The raven snatches a stone from your pouch and flees!');
    }
    stepToward(g, f, f.stole ? 1 : g.x, f.stole ? 1 : g.y);
    return;
  }
  if (d <= 1) {
    let dmg = ENEMIES[f.kind].dmg;
    if (f.kind === 'wolf' && here(g).foes.some((o) => o !== f && o.kind === 'wolf' && o.hp > 0 && dist(o.x, o.y, g.x, g.y) <= 1)) dmg += 2;
    if (g.saltTurns > 0 && f.kind !== 'wraith') { say(g, `The ${ENEMIES[f.kind].name} will not cross your salt.`); return; }
    hurt(g, dmg, `The ${ENEMIES[f.kind].name} bites`);
    return;
  }
  // wolves aim for the tile beside you opposite their packmate; others just close
  if (f.kind === 'wolf') {
    const mate = here(g).foes.find((o) => o !== f && o.kind === 'wolf' && o.hp > 0);
    const tx = mate ? g.x + Math.sign(g.x - mate.x) : g.x;
    const ty = mate ? g.y + Math.sign(g.y - mate.y) : g.y;
    stepToward(g, f, tx, ty);
  } else if (f.kind === 'archer' && d < 4) {
    stepToward(g, f, f.x + Math.sign(f.x - g.x) * 3, f.y + Math.sign(f.y - g.y) * 3);
  } else {
    stepToward(g, f, g.x, g.y);
    if (f.kind === 'wraith' && dist(f.x, f.y, g.x, g.y) > 1) stepToward(g, f, g.x, g.y);
  }
}
