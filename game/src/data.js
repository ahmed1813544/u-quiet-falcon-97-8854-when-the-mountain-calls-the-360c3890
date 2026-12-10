// The cast of the pass: regions, gear, beasts and quests.
// Gear is the decision engine of the game — you carry only three pieces,
// each one opens a route or answers a danger, and none of them is free.

export const REGION_NAMES = [
  'Trailhead Pines', 'The Listening Shrine', 'Scree Switchbacks',
  'Frozen Tarn', 'Thorn Hollow', 'The Broken Causeway',
  'Wraith Gallery', 'Howling Saddle', 'The Summit Vault',
];

export const REGION_BLURBS = [
  'Where the valley lets go of you.',
  'A true clue waits here. It never lies.',
  'Loose stone talks. Everything hears it.',
  'Ice remembers every careless step.',
  'Thorns keep what they catch.',
  'A chasm, and three ways across it.',
  'Things drift through the walls here.',
  'Wind, wolves, and nowhere to hide.',
  'Whatever the mountain called you for.',
];

// glyph, colour, passable, and what standing there does to you
export const TERRAIN = {
  '#': { name: 'mountain wall', fg: '#8d99b8', bg: '#232a3d', solid: true },
  '.': { name: 'packed snow', fg: '#5b6a8c', bg: '#161c2b' },
  ',': { name: 'pine needles', fg: '#3f7a52', bg: '#12241a' },
  'T': { name: 'pine', fg: '#57c47e', bg: '#12241a', solid: true },
  '*': { name: 'black ice', fg: '#bfe9ff', bg: '#1d3a52', ice: true },
  '~': { name: 'meltwater', fg: '#5fc7e8', bg: '#12303f', water: true },
  ':': { name: 'scree', fg: '#c9b18a', bg: '#2b2417', noisy: true },
  '%': { name: 'thorn scrub', fg: '#e86a92', bg: '#2c1622', thorn: true },
  '^': { name: 'cracked boulder', fg: '#d8c9a3', bg: '#2e2a20', solid: true, cracked: true },
  '=': { name: 'plank bridge', fg: '#d9a05b', bg: '#33220f' },
  '+': { name: 'shrine door', fg: '#ffd97a', bg: '#3a2d10' },
  '>': { name: 'pass onward', fg: '#ffe9a8', bg: '#3d3413' },
  '<': { name: 'pass back', fg: '#a8c8ff', bg: '#16263d' },
  ' ': { name: 'the drop', fg: '#000000', bg: '#05070d', chasm: true },
  '!': { name: 'fire vent', fg: '#ff9a3c', bg: '#3d1e0c', vent: true },
  '&': { name: 'the objective', fg: '#ffe45e', bg: '#4a3a08' },
};

export const GEAR = {
  crampons: {
    glyph: '[', name: 'Crampons', short: 'CRAMPONS',
    blurb: 'No sliding on ice. Kicks bite (+1 bump damage).',
    use: 'Passive. Ice is just ground to you.',
  },
  rope: {
    glyph: '(', name: 'Rope & Pitons', short: 'ROPE',
    blurb: 'Cross chasms anywhere. [1-3] pull a beast to you.',
    use: 'Use: drag the nearest beast beside you (1 stamina).',
  },
  lantern: {
    glyph: '(', name: 'Storm Lantern', short: 'LANTERN',
    blurb: 'Wraiths are solid in its light. Burns thorn away.',
    use: 'Use: flash — blind every beast in sight (2 stamina).',
  },
  bell: {
    glyph: '(', name: 'Iron Bell', short: 'IRON BELL',
    blurb: 'Wraiths and curses recoil. Wolves come to listen.',
    use: 'Use: ring — stun wraiths, draw wolves (1 stamina).',
  },
  salt: {
    glyph: '(', name: 'Salt Pouch', short: 'SALT',
    blurb: 'Beasts and curse-wards will not cross a salt line.',
    use: 'Use: scatter salt — beasts keep their distance (1 stamina).',
  },
  maul: {
    glyph: '(', name: 'Quarry Maul', short: 'MAUL',
    blurb: 'Smash cracked boulders. Shoves send beasts flying.',
    use: 'Passive. Bump a ^ boulder to break it open.',
  },
  cloak: {
    glyph: '(', name: 'Ash Cloak', short: 'ASH CLOAK',
    blurb: 'Silent on scree. Fire vents and thorns spare you.',
    use: 'Passive. The mountain cannot hear or burn you.',
  },
  poultice: {
    glyph: '!', name: 'Herbal Poultice', short: 'POULTICE',
    blurb: 'Mends 6 wounds. Gone when used — the slot is the price.',
    use: 'Use: heal 6 HP.',
  },
};
for (const g of Object.values(GEAR)) if (g.glyph === '(') g.glyph = ')';

export const ENEMIES = {
  wolf: {
    glyph: 'w', name: 'Pass Wolf', hp: 4, dmg: 2, fg: '#d7dde8',
    tell: 'circles to flank — +2 damage beside a packmate',
  },
  goat: {
    glyph: 'g', name: 'Crag Goat', hp: 5, dmg: 3, fg: '#f2d492',
    tell: 'paws the ground, then charges in a straight line',
  },
  wraith: {
    glyph: 'W', name: 'Gallery Wraith', hp: 4, dmg: 3, fg: '#b8a6ff',
    tell: 'drifts through walls; only lantern-light makes it solid',
  },
  archer: {
    glyph: 'a', name: 'Toll Archer', hp: 4, dmg: 2, fg: '#ffb37a',
    tell: 'keeps 4 tiles away and looses arrows down clear lines',
  },
  troll: {
    glyph: 'O', name: 'Scree Troll', hp: 12, dmg: 4, fg: '#9fe8a8',
    tell: 'slow; its slam lands on every tile around it — step out',
  },
  raven: {
    glyph: 'r', name: 'Thief Raven', hp: 2, dmg: 0, fg: '#9ad1ff',
    tell: 'steals a stone or poultice, then flees for the trees',
  },
  beast: {
    glyph: 'B', name: 'The Howling Beast', hp: 16, dmg: 4, fg: '#ff7a6b',
    tell: 'the quest itself: it charges, and salt turns it aside',
  },
};

export const QUESTS = {
  relic: {
    title: 'Recover the Sun Relic',
    verb: 'Take the Sun Relic (&) from the Summit Vault, then get back down to the Trailhead.',
    done: 'The Sun Relic is in your pack. Now the pass wants it back.',
  },
  curse: {
    title: 'Break the Bell Curse',
    verb: 'Ring the cursed bell (&) in the Summit Vault to break it, then return to the Trailhead.',
    done: 'The bell cracks. Something in the mountain stops holding its breath.',
  },
  beast: {
    title: 'Drive Out the Howling Beast',
    verb: 'Drive the Howling Beast (B) from the Summit Vault, then return to the Trailhead.',
    done: 'The howling stops. The silence that follows is worse.',
  },
};
