// Staged scenes for screenshots: each one is a real game state built with
// the engine's own rules (same seed, same telegraphs), frozen at the moment
// that shows a decision. ?shot=cover|clue|return|end&seed=...

import { createGame, refreshIntents, say } from './engine.js';
import { stormRegion } from './world.js';

function place(g, region, x, y) {
  g.region = region;
  g.regions.forEach((r, i) => { r.visited = i <= region; });
  g.x = x; g.y = y;
}

function setFoe(g, kind, x, y, hp) {
  const foe = { kind, x, y, hp: hp ?? 99, homeX: x, homeY: y, stun: 0, blind: 0, stole: false };
  if (hp === undefined) foe.hp = { wolf: 4, goat: 5, wraith: 4, archer: 4, troll: 12, raven: 2, beast: 16 }[kind];
  g.regions[g.region].foes.push(foe);
  return foe;
}

export function stagedGame(name, seed) {
  const g = createGame(seed);
  g.log = [];
  if (name === 'cover') {
    // An ordinary encounter with four real answers: the goat's red charge
    // line, the archer's clear shot, thorn scrub to shove into, salt underfoot.
    place(g, 5, 17, 9);
    g.regions[5].foes = [];
    setFoe(g, 'goat', 11, 9);
    setFoe(g, 'archer', 17, 3);
    setFoe(g, 'wolf', 14, 12);
    for (let y = 7; y <= 11; y++) g.regions[5].grid[y][19] = y === 9 ? '.' : '%';
    g.regions[5].items = [{ id: 'salt', x: 17, y: 9 }, { id: 'rope', x: 25, y: 6 }];
    g.gear = ['crampons', 'lantern', 'poultice'];
    g.hp = 11; g.stamina = 4; g.stones = 2; g.turn = 87; g.clueRead = true;
    say(g, 'The goat paws the stone. Its charge line is red — and you are on it.');
    say(g, 'Step off the line, shove it into the thorns, stone it, or take the salt and leave the poultice.');
  } else if (name === 'clue') {
    place(g, 1, 22, 6);
    g.gear = ['lantern'];
    g.clueRead = true; g.turn = 24;
    g.regions[1].items = [{ id: 'bell', x: 20, y: 8 }, { id: 'lantern', x: 25, y: 8 }];
    say(g, 'The shrine clue is carved deep. It has never lied to anyone.');
    say(g, 'Bell or lantern? Three slots, eight regions to go. Choose for the danger ahead.');
  } else if (name === 'return') {
    place(g, 5, 17, 9);
    g.phase = 'return';
    for (const r of g.regions) stormRegion(r, g.seed);
    g.gear = ['rope', 'crampons', 'salt'];
    g.hp = 8; g.stamina = 3; g.stones = 1; g.turn = 231; g.clueRead = true; g.kills = 6;
    say(g, 'The plank bridge is gone. The chasm lips are black ice now.');
    say(g, 'Good thing you kept the rope. Night hunters stalk every region behind you.');
  } else if (name === 'end') {
    place(g, 7, 20, 9);
    g.phase = 'dead'; g.hp = 0; g.turn = 196; g.kills = 5; g.clueRead = true;
    g.gear = ['lantern', 'maul'];
    g.cause = 'The Scree Troll slam lands';
    say(g, 'You read the red tiles a turn too late.');
  } else {
    return createGame(seed);
  }
  refreshIntents(g);
  return g;
}
