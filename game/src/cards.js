// cards.js — the card pool, factions and rivals of Emberfall Duel.
// Pure data: no rules live here, the engine reads these definitions.

export const FACTIONS = {
  ember: { name: 'Ember', glyph: '▲', hue: '#ff7a3c', deep: '#7a2408' },
  tide:  { name: 'Tide',  glyph: '●', hue: '#4cc3ff', deep: '#0b3d63' },
  thorn: { name: 'Thorn', glyph: '◆', hue: '#7fe07a', deep: '#1d4d18' },
  gloom: { name: 'Gloom', glyph: '■', hue: '#c792ff', deep: '#3d1a63' },
};

// effect fields the engine understands:
//   dmg, block, heal, burn, poison, draw, energy,
//   cashBurn (damage per burn stack on foe), cashPoison, exhaust
export const CARDS = {
  strike:  { name: 'Strike',        cost: 1, faction: 'ember', icon: '⚔',
             text: 'Deal 6 damage.', fx: { dmg: 6 } },
  slam:    { name: 'Heavy Slam',    cost: 2, faction: 'ember', icon: '🔨',
             text: 'Deal 11 damage.', fx: { dmg: 11 } },
  dart:    { name: 'Ember Dart',    cost: 1, faction: 'ember', icon: '🔥',
             text: 'Deal 4. Apply 2 Burn.', fx: { dmg: 4, burn: 2 } },
  fan:     { name: 'Fan the Flames', cost: 1, faction: 'ember', icon: '🌪',
             text: 'Deal 3 per Burn on the foe.', fx: { cashBurn: 3 } },
  guard:   { name: 'Guard',         cost: 1, faction: 'tide', icon: '🛡',
             text: 'Gain 7 Block.', fx: { block: 7 } },
  wall:    { name: 'Iron Wall',     cost: 2, faction: 'tide', icon: '🧱',
             text: 'Gain 13 Block.', fx: { block: 13 } },
  riposte: { name: 'Riposte',       cost: 2, faction: 'tide', icon: '🤺',
             text: 'Gain 6 Block. Deal 6.', fx: { block: 6, dmg: 6 } },
  mend:    { name: 'Mend',          cost: 1, faction: 'tide', icon: '✚',
             text: 'Heal 7 life.', fx: { heal: 7 } },
  venom:   { name: 'Venom Needle',  cost: 1, faction: 'thorn', icon: '☠',
             text: 'Deal 3. Apply 3 Poison.', fx: { dmg: 3, poison: 3 } },
  bloom:   { name: 'Venom Bloom',   cost: 1, faction: 'thorn', icon: '🌸',
             text: 'Deal 2 per Poison on the foe.', fx: { cashPoison: 2 } },
  thorns:  { name: 'Thornmail',     cost: 1, faction: 'thorn', icon: '🌵',
             text: 'Gain 5 Block. Apply 2 Poison.', fx: { block: 5, poison: 2 } },
  surge:   { name: 'Surge',         cost: 0, faction: 'gloom', icon: '🃏',
             text: 'Draw 2 cards.', fx: { draw: 2 } },
  focus:   { name: 'Focus',         cost: 0, faction: 'gloom', icon: '✦',
             text: 'Gain 2 Energy. Exhaust.', fx: { energy: 2, exhaust: true } },
  leech:   { name: 'Soul Leech',    cost: 2, faction: 'gloom', icon: '🦇',
             text: 'Deal 7. Heal 4.', fx: { dmg: 7, heal: 4 } },
  hex:     { name: 'Wither Hex',    cost: 1, faction: 'gloom', icon: '👁',
             text: 'Apply 2 Burn and 2 Poison.', fx: { burn: 2, poison: 2 } },
};

// The hero's starting deck: 20 cards, every faction represented twice over
// so resonance lines are always within reach of a good draw.
export const HERO_DECK = [
  'strike', 'strike', 'strike', 'slam', 'dart', 'dart', 'fan',
  'guard', 'guard', 'wall', 'riposte', 'mend',
  'venom', 'venom', 'bloom', 'thorns',
  'surge', 'focus', 'leech', 'hex',
];

// Three rivals, escalating. `temper` steers the AI: how greedily it
// spends on damage vs. guarding, and how often it holds a card back.
export const RIVALS = [
  {
    name: 'Bram the Brute', title: 'first rival · all muscle', glyph: '♞',
    life: 27, energy: 3, temper: 0.85,
    deck: ['strike', 'strike', 'strike', 'slam', 'slam', 'guard',
           'dart', 'thorns', 'surge', 'mend', 'strike', 'guard'],
    taunt: 'Bram cracks his knuckles. “Cards? I just hit things.”',
  },
  {
    name: 'Sister Vex', title: 'second rival · poison & patience', glyph: '♝',
    life: 30, energy: 3, temper: 0.45,
    deck: ['venom', 'venom', 'venom', 'bloom', 'hex', 'thorns',
           'guard', 'wall', 'mend', 'dart', 'leech', 'surge', 'strike'],
    taunt: 'Sister Vex smiles. “Every needle is a promise.”',
  },
  {
    name: 'The Ashen King', title: 'final rival · burn it all', glyph: '♚',
    life: 41, energy: 4, temper: 0.65,
    deck: ['dart', 'dart', 'fan', 'slam', 'strike', 'hex',
           'wall', 'riposte', 'leech', 'focus', 'surge', 'mend', 'venom', 'slam'],
    taunt: 'The Ashen King rises. “Kneel, or kindle.”',
  },
];

export const HERO_LIFE = 30;
export const HERO_ENERGY = 3;
export const HAND_OPENING = 5;
export const HAND_MAX = 7;
export const HEAL_BETWEEN_DUELS = 8;
export const COMBO_AT = 3;          // cards in one turn that trigger Combo
export const COMBO_DAMAGE = 4;
export const RESONANCE_BONUS = 2;   // extra on the 2nd same-faction card
