// Drawing the pass. Everything is ASCII on a canvas: the map must read at
// a glance, so terrain is colour-coded, danger is red, and the side panel
// always answers four questions — where am I, what is the quest, what does
// the clue say, and what am I carrying instead of what I left behind?

import { W, H } from './world.js';
import { ENEMIES, GEAR, QUESTS, REGION_BLURBS, TERRAIN } from './data.js';
import { dangerTiles, here } from './engine.js';

const CW = 16.5, CH = 27, MX = 14, MY = 62;
const PX = 756, PW = 510;

function wrap(ctx, text, maxWidth) {
  const words = String(text).split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

function text(ctx, str, x, y, size, colour, bold = false, align = 'left') {
  ctx.font = `${bold ? '700 ' : ''}${size}px "DejaVu Sans Mono", ui-monospace, monospace`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(str, x, y);
  ctx.textAlign = 'left';
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = '#101827';
  ctx.strokeStyle = '#33507a';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill(); ctx.stroke();
  if (title) text(ctx, title, x + 12, y + 7, 13, '#7fb2e8', true);
}

function bar(ctx, x, y, w, frac, colour, label) {
  ctx.fillStyle = '#1c2942'; ctx.fillRect(x, y, w, 13);
  ctx.fillStyle = colour; ctx.fillRect(x, y, Math.max(0, w * frac), 13);
  text(ctx, label, x + 6, y + 1, 11, '#ffffff', true);
}

export function draw(ctx, g, ui = {}) {
  ctx.fillStyle = g.phase === 'return' ? '#0b1020' : '#0d1322';
  ctx.fillRect(0, 0, 1280, 720);
  drawHeader(ctx, g);
  drawMap(ctx, g);
  drawSide(ctx, g);
  drawLog(ctx, g);
  if (ui.help) drawHelp(ctx);
  if (g.phase === 'dead' || g.phase === 'won') drawEnd(ctx, g);
}

function drawHeader(ctx, g) {
  text(ctx, 'WHEN THE MOUNTAIN CALLS', 14, 8, 27, '#ffe9a8', true);
  text(ctx, 'an ASCII roguelike of gear, clues and the way back down', 14, 38, 13, '#8fa8c8');
  const phase = g.phase === 'return' ? 'RETURN — THE PASS HAS CHANGED' : g.phase === 'won' ? 'HOME' : g.phase === 'dead' ? 'DEAD' : 'THE CLIMB';
  ctx.fillStyle = g.phase === 'return' ? '#5a1f2b' : '#1d3a2a';
  ctx.beginPath(); ctx.roundRect(880, 10, 386, 34, 8); ctx.fill();
  text(ctx, phase, 1073, 17, 17, g.phase === 'return' ? '#ffb3a8' : '#a8e8c0', true, 'center');
}

function drawMap(ctx, g) {
  const region = here(g);
  const danger = dangerTiles(g);
  ctx.fillStyle = '#0a0f1c';
  ctx.strokeStyle = '#33507a'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(MX - 6, MY - 6, W * CW + 12, H * CH + 12, 8); ctx.fill(); ctx.stroke();
  ctx.font = '700 21px "DejaVu Sans Mono", ui-monospace, monospace';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = region.grid[y][x];
    const t = TERRAIN[ch] || TERRAIN['.'];
    const px = MX + x * CW, py = MY + y * CH;
    ctx.fillStyle = danger.has(x + ',' + y) ? '#6e1f2b' : t.bg;
    ctx.fillRect(px, py, CW, CH);
    if (danger.has(x + ',' + y)) {
      ctx.strokeStyle = '#ff5a4e'; ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, CW - 1, CH - 1);
    }
    ctx.fillStyle = t.fg;
    if (ch !== ' ') ctx.fillText(ch, px + CW / 2, py + CH / 2 + 1);
  }
  // gear on the ground, named in the panel when you stand on it
  for (const item of region.items) {
    const px = MX + item.x * CW, py = MY + item.y * CH;
    ctx.fillStyle = '#4a3a08'; ctx.fillRect(px, py, CW, CH);
    ctx.fillStyle = '#ffd94d';
    ctx.fillText(GEAR[item.id].glyph, px + CW / 2, py + CH / 2 + 1);
  }
  for (const f of region.foes) {
    if (f.hp <= 0) continue;
    const px = MX + f.x * CW, py = MY + f.y * CH;
    ctx.fillStyle = f.stun > 0 || f.blind > 0 ? '#2a2f45' : '#3d1420';
    ctx.fillRect(px, py, CW, CH);
    ctx.fillStyle = ENEMIES[f.kind].fg;
    ctx.fillText(ENEMIES[f.kind].glyph, px + CW / 2, py + CH / 2 + 1);
    // a thin health tick so a wounded beast reads at a glance
    ctx.fillStyle = '#57c47e';
    ctx.fillRect(px + 1, py + CH - 3, (CW - 2) * Math.max(0, f.hp / ENEMIES[f.kind].hp), 2);
  }
  const px = MX + g.x * CW, py = MY + g.y * CH;
  ctx.fillStyle = '#ffe45e'; ctx.fillRect(px, py, CW, CH);
  ctx.fillStyle = '#14100a';
  ctx.fillText('@', px + CW / 2, py + CH / 2 + 1);
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  if (g.phase === 'return') text(ctx, '* night storm over the pass *', MX + 8, MY + H * CH - 22, 13, '#b8c8ff', true);
}

function drawSide(ctx, g) {
  const region = here(g);
  panel(ctx, PX, MY - 6, PW, 126, `SEED ${g.seed}   ·   REGION ${g.region + 1}/9 — ${region.name.toUpperCase()}`);
  text(ctx, REGION_BLURBS[g.region], PX + 12, MY + 20, 13, '#8fa8c8');
  bar(ctx, PX + 12, MY + 42, 220, g.hp / g.maxHp, '#e84e5a', `HP ${g.hp}/${g.maxHp}`);
  bar(ctx, PX + 244, MY + 42, 118, g.stamina / g.maxStamina, '#57b8c4', `STAMINA ${g.stamina}`);
  text(ctx, `stones ${g.stones} · turn ${g.turn}`, PX + PW - 12, MY + 43, 13, '#d7dde8', true, 'right');
  drawPassMap(ctx, g, PX + 12, MY + 66);

  panel(ctx, PX, MY + 128, PW, 118, `QUEST — ${QUESTS[g.questKind].title.toUpperCase()}${g.phase === 'return' ? '  (DONE: GET HOME)' : ''}`);
  ctx.font = '14px "DejaVu Sans Mono", monospace';
  let y = MY + 152;
  for (const line of wrap(ctx, g.phase === 'return' ? 'Quest done. Return through the changed pass to region 1 and leave by <. Death still ends the run.' : QUESTS[g.questKind].verb, PW - 24)) {
    text(ctx, line, PX + 12, y, 14, '#f2e7c8'); y += 18;
  }
  ctx.font = '13px "DejaVu Sans Mono", monospace';
  for (const line of wrap(ctx, g.clueRead ? g.clue : 'The true clue waits at the shrine (+) in region 2. It never lies — plan your gear around it.', PW - 24)) {
    text(ctx, line, PX + 12, y + 2, 13, '#a8e8c0'); y += 17;
  }

  panel(ctx, PX, MY + 254, PW, 140, 'GEAR — 3 SLOTS. WHAT YOU LEAVE BEHIND IS THE DECISION.');
  y = MY + 278;
  for (let i = 0; i < 3; i++) {
    const id = g.gear[i];
    ctx.fillStyle = g.swapFor ? '#5a3a10' : '#16233a';
    ctx.beginPath(); ctx.roundRect(PX + 12, y, PW - 24, 30, 6); ctx.fill();
    if (id) {
      text(ctx, `[${i + 1}] ${GEAR[id].short}`, PX + 20, y + 3, 15, '#ffd94d', true);
      text(ctx, GEAR[id].blurb, PX + 20, y + 19, 11.5, '#b8c8e0');
    } else {
      text(ctx, `[${i + 1}] — empty slot —`, PX + 20, y + 7, 14, '#5b6a8c');
    }
    y += 34;
  }
  const ground = region.items.find((i) => i.x === g.x && i.y === g.y);
  if (ground) text(ctx, `ON THE GROUND: ${GEAR[ground.id].name} — press G${g.gear.length >= 3 ? ', then 1-3 to swap' : ' to take'}`, PX + 12, y + 1, 13, '#ffe45e', true);
  else {
    const near = region.items.map((i) => GEAR[i.id].short).join(' · ');
    text(ctx, near ? `in this region: ${near}  ( ) on the map` : 'no gear left in this region', PX + 12, y + 1, 12.5, '#8fa8c8');
  }

  panel(ctx, PX, MY + 402, PW, 123, 'BEASTS — RED TILES ARE NEXT TURN. ANSWER THE TELEGRAPH.');
  y = MY + 426;
  const foes = region.foes.filter((f) => f.hp > 0)
    .sort((a, b) => Math.abs(a.x - g.x) + Math.abs(a.y - g.y) - (Math.abs(b.x - g.x) + Math.abs(b.y - g.y)))
    .slice(0, 4);
  if (!foes.length) text(ctx, 'Nothing hunts here. For now.', PX + 12, y, 14, '#8fa8c8');
  for (const f of foes) {
    text(ctx, `${ENEMIES[f.kind].glyph} ${ENEMIES[f.kind].name} ${f.hp}hp`, PX + 12, y, 13.5, ENEMIES[f.kind].fg, true);
    ctx.font = '12px "DejaVu Sans Mono", monospace';
    const lines = wrap(ctx, f.intent ? f.intent.text : ENEMIES[f.kind].tell, PW - 190);
    text(ctx, lines[0] || '', PX + 178, y + 1, 12, f.intent && f.intent.tiles.length ? '#ff9a8a' : '#b8c8e0');
    if (lines[1]) text(ctx, lines[1], PX + 178, y + 15, 12, '#8fa8c8');
    y += lines[1] ? 32 : 24;
  }
}

function drawPassMap(ctx, g, x, y) {
  // the whole pass at a glance: nine regions, where you are, what is done
  for (let i = 0; i < 9; i++) {
    const nx = x + i * 54;
    ctx.fillStyle = i === g.region ? '#ffe45e' : g.regions[i].visited ? '#2a4a6a' : '#16233a';
    ctx.beginPath(); ctx.roundRect(nx, y, 42, 30, 6); ctx.fill();
    text(ctx, String(i + 1), nx + 21, y + 3, 16, i === g.region ? '#14100a' : '#d7dde8', true, 'center');
    text(ctx, i === 8 ? '&' : i === 1 ? '+' : '·', nx + 21, y + 18, 11, i === g.region ? '#14100a' : '#7fb2e8', true, 'center');
    if (i < 8) text(ctx, g.phase === 'return' ? '<' : '>', nx + 47, y + 8, 13, '#7fb2e8', true, 'center');
  }
  text(ctx, g.phase === 'return' ? 'way home <' : 'climb >', x, y + 34, 11, '#8fa8c8');
}

function drawLog(ctx, g) {
  panel(ctx, 8, 592, 728, 120, 'THE MOUNTAIN SAYS');
  let y = 616;
  for (const line of g.log.slice(-3)) {
    ctx.font = '14px "DejaVu Sans Mono", monospace';
    for (const part of wrap(ctx, '> ' + line, 700).slice(0, 2)) {
      text(ctx, part, 20, y, 14, '#e8eef8'); y += 18;
    }
  }
  panel(ctx, PX, 592, PW, 120, 'YOUR MOVE — EVERY TURN IS A CHOICE');
  const options = [
    'Move / bump-strike: arrows, WASD, HJKL + diagonals',
    'Shift+dir SHOVE into thorn/vent/drop · F throw stone',
    'Space BRACE (+stamina, half damage) · 1-3 use gear',
    'G take/swap gear · . wait · ? help · N new seed',
  ];
  y = 616;
  for (const line of options) { text(ctx, line, PX + 12, y, 13.5, '#d7dde8'); y += 20; }
  text(ctx, 'Pure ASCII — no external art. Original game, no libraries.', PX + 12, y + 2, 11.5, '#5b6a8c');
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(5,8,16,0.92)'; ctx.fillRect(140, 60, 1000, 600);
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2; ctx.strokeRect(140, 60, 1000, 600);
  text(ctx, 'HOW TO CROSS THE PASS', 640, 84, 30, '#ffe9a8', true, 'center');
  const lines = [
    '@ you.  > onward, < back.  Nine regions, one quest, then the changed way home.',
    '',
    'READ THE RED: beasts telegraph next turn. A goat charges its red line, a troll',
    'slams every red tile, an archer shoots down a clear line. Step off, shove the',
    'beast into thorn / vent / the drop, stone it mid-charge, brace, or spend gear.',
    '',
    'GEAR IS THE GAME: three slots only. Crampons hold ice, rope crosses chasms and',
    'pulls beasts, a lantern makes wraiths solid, a bell stuns them but calls wolves,',
    'salt turns beasts aside, a maul opens cracked rock, a cloak silences scree.',
    'Every region offers answers to dangers ahead — you cannot carry them all.',
    '',
    'THE CLUE NEVER LIES: read it at the shrine (+) in region 2, then choose gear.',
    'THE WAY BACK IS DIFFERENT: storm, night hunters, cracked ice, a fallen bridge.',
    'DEATH ENDS THE RUN. There is no reload. A new seed is a new mountain.',
    '',
    'Arrows/WASD/HJKL move · Shift+dir shove · F stone · Space brace · 1-3 gear',
    'G take/swap · . wait · ? close help · N new seed (type it in the address bar: ?seed=word)',
  ];
  let y = 140;
  for (const line of lines) { text(ctx, line, 190, y, 17, '#e8eef8'); y += 27; }
}

function drawEnd(ctx, g) {
  const won = g.phase === 'won';
  ctx.fillStyle = 'rgba(5,8,16,0.88)'; ctx.fillRect(240, 150, 800, 420);
  ctx.strokeStyle = won ? '#57c47e' : '#e84e5a'; ctx.lineWidth = 3; ctx.strokeRect(240, 150, 800, 420);
  text(ctx, won ? 'YOU CAME DOWN ALIVE' : 'THE MOUNTAIN KEEPS YOU', 640, 190, 38, won ? '#a8e8c0' : '#ff9a8a', true, 'center');
  const lines = won ? [
    `${QUESTS[g.questKind].title} — done, and home again.`,
    `Seed ${g.seed} · ${g.turn} turns · ${g.kills} beasts felled · ${g.hp} HP to spare`,
    `Gear carried out: ${g.gear.map((id) => GEAR[id].name).join(', ') || 'nothing but your nerve'}`,
    `SCORE ${g.score}`,
  ] : [
    `Death ends the run. ${g.cause}.`,
    `Seed ${g.seed} · fell in region ${g.region + 1}/9 (${here(g).name}) on turn ${g.turn}`,
    `${QUESTS[g.questKind].title} — ${g.phase === 'return' ? 'done, but the way home won' : 'unfinished'}. ${g.kills} beasts felled.`,
    'Permadeath: this @ is gone. The pass resets only for a new seed.',
  ];
  let y = 260;
  for (const line of lines) { text(ctx, line, 640, y, 18, '#e8eef8', false, 'center'); y += 36; }
  text(ctx, 'Press N for a new seed · ?seed=yourword in the address bar for a chosen mountain', 640, 470, 15, '#8fa8c8', false, 'center');
  text(ctx, 'Pure ASCII, drawn in code — no external art to credit. An original roguelike.', 640, 510, 14, '#5b6a8c', false, 'center');
}
