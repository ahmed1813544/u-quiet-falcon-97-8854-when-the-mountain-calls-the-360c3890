// Boot and input: keyboard turns first, mouse as a second way to step.
// The game is fully offline — no network, no libraries, pure ASCII.

import { act, createGame } from './engine.js';
import { draw } from './render.js';
import { stagedGame } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = params.get('seed') || 'falcon-97';
const shot = params.get('shot');

let game = shot ? stagedGame(shot, seed) : createGame(seed);
let help = params.get('help') === '1';

function frame() {
  draw(ctx, game, { help });
  const status = document.getElementById('status');
  if (status) status.textContent = game.log[game.log.length - 1] || '';
}
frame();

const DIRS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
  q: [-1, -1], e: [1, -1], z: [-1, 1], c: [1, 1],
};

addEventListener('keydown', (event) => {
  const key = event.key;
  if (key === '?') { help = !help; frame(); return; }
  if (help) { help = false; frame(); return; }
  if (key === 'N' || ((game.phase === 'dead' || game.phase === 'won') && key.toLowerCase() === 'n')) {
    const next = 'pass-' + Math.floor(Math.random() * 100000);
    location.search = '?seed=' + next;
    return;
  }
  let action = null;
  const dir = DIRS[key] || DIRS[key.toLowerCase()];
  if (dir && key !== 'n') action = event.shiftKey ? { shove: dir } : { move: dir };
  else if (key === ' ') action = 'brace';
  else if (key === '.') action = 'wait';
  else if (key.toLowerCase() === 'f') action = 'throw';
  else if (key.toLowerCase() === 'g') action = 'pickup';
  else if (key === 'Escape') action = { swap: -1 };
  else if (['1', '2', '3'].includes(key)) {
    action = game.swapFor ? { swap: Number(key) - 1 } : { use: Number(key) - 1 };
  }
  if (action) {
    event.preventDefault();
    act(game, action);
    frame();
  }
});

// Mouse: click a tile and take one turn stepping toward it (or striking /
// shoving with Shift). One click, one turn — the telegraphs still rule.
canvas.addEventListener('click', (event) => {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * 1280 / rect.width;
  const py = (event.clientY - rect.top) * 720 / rect.height;
  const tx = Math.floor((px - 14) / 16.5);
  const ty = Math.floor((py - 62) / 27);
  const dx = Math.sign(tx - game.x), dy = Math.sign(ty - game.y);
  if (dx || dy) {
    act(game, event.shiftKey ? { shove: [dx, dy] } : { move: [dx, dy] });
    frame();
  }
});
