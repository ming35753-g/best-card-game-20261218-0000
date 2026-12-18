// main.js — boot, input and event playback for Emberfall Duel.
// The engine resolves a whole action at once; here its events are
// replayed with small delays so cards, hits and floaters land in order.

import { Duel } from './engine.js';
import { CARDS, RIVALS } from './cards.js';
import * as view from './render.js';
import { sfx, toggleMute } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || ((Math.random() * 1e9) | 0);
const duel = new Duel(seed);
let busy = false;               // true while events are animating
let logLines = [];

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const FAST = params.has('fast');            // headless bot: no delays
const pace = (ms) => (FAST ? Promise.resolve() : wait(ms));

function fitStage() {
  const s = Math.min(innerWidth / 1280, innerHeight / 720);
  document.getElementById('stage').style.transform = `scale(${s})`;
}
addEventListener('resize', fitStage);
fitStage();

function log(text) {
  logLines.push(text);
  view.setLog(logLines.slice(-1)[0] || '');
}

function describePlay(who, card) {
  const name = who === 'hero' ? 'You play' : `${duel.rival.name} plays`;
  return `${name} ${card.def.icon} ${card.def.name} — ${card.def.text}`;
}

// Replay one batch of engine events with sound + motion, then repaint.
async function playEvents(events) {
  for (const ev of events) {
    switch (ev.type) {
      case 'duel-start':
        view.showScreen('battle');
        log(ev.rival.taunt);
        view.banner(ev.rival.name.toUpperCase(), 'foe');
        sfx.turn();
        break;
      case 'draw':
        if (ev.who === 'hero') sfx.deal();
        break;
      case 'play':
        view.flashCard(ev.card.uid);
        log(describePlay(ev.who, ev.card));
        sfx.play();
        await pace(330);
        break;
      case 'damage': {
        const big = ev.amount >= 9;
        view.floater(ev.who, `-${ev.amount}`,
          ev.kind === 'combo' ? 'combo' : ev.who === 'hero' ? 'hero-dmg' : 'dmg');
        view.shake(ev.who);
        view.burstOver(ev.who,
          ev.kind === 'burn' ? '#ff7a3c' : ev.kind === 'poison' ? '#7fe07a' : '#ffd97a',
          big ? 42 : 24);
        if (ev.kind === 'burn') sfx.burn();
        else if (ev.kind === 'poison') sfx.poison();
        else sfx.hit(big);
        if (ev.blocked) log(`🛡 Block absorbed ${ev.blocked} of it.`);
        await pace(300);
        break;
      }
      case 'blocked':
        view.floater(ev.who, `🛡 ${ev.amount}`, 'block');
        sfx.blocked();
        await pace(220);
        break;
      case 'block':
        view.floater(ev.who, `🛡 +${ev.amount}`, 'block');
        sfx.block();
        break;
      case 'heal':
        if (ev.amount > 0) {
          view.floater(ev.who, `✚ +${ev.amount}`, 'heal');
          sfx.heal();
        }
        break;
      case 'status':
        view.floater(ev.who,
          ev.kind === 'burn' ? `🔥 Burn ${ev.stacks}` : `☠ Poison ${ev.stacks}`,
          'status');
        break;
      case 'resonance':
        log(`✦ Resonance! The second ${ev.faction} card hits harder.`);
        view.banner('RESONANCE ✦');
        sfx.combo();
        await pace(260);
        break;
      case 'combo':
        log('💥 COMBO! Three cards in a turn: +4 damage and draw.');
        view.banner('COMBO! 💥');
        sfx.combo();
        await pace(320);
        break;
      case 'energy':
        log('✦ Focus: +2 Energy.');
        break;
      case 'reshuffle':
        log('♻ Discard pile shuffled back into the deck.');
        break;
      case 'hero-turn':
        if (ev.turn > 1) { view.banner('YOUR TURN'); sfx.turn(); }
        break;
      case 'foe-turn':
        view.banner(`${duel.rival.name.toUpperCase()} ACTS`, 'foe');
        await pace(420);
        break;
      case 'duel-won':
        view.emberRain(90);
        sfx.win();
        await pace(700);
        view.renderEnd(duel, 'duel-won');
        view.showScreen('end');
        break;
      case 'won':
        view.emberRain(220);
        sfx.win();
        await pace(800);
        view.renderEnd(duel, 'won');
        view.showScreen('end');
        break;
      case 'lost':
        sfx.lose();
        await pace(700);
        view.renderEnd(duel, 'lost');
        view.showScreen('end');
        break;
      default:
        break;
    }
    view.renderBattle(duel, onCardClick);
  }
  view.renderBattle(duel, onCardClick);
}

async function act(events) {
  if (!events.length) return;
  busy = true;
  await playEvents(events);
  busy = false;
}

function onCardClick(index) {
  if (busy || duel.phase !== 'hero') return;
  if (!duel.canPlay(index)) { log('Not enough energy for that card.'); return; }
  act(duel.playHeroCard(index));
}

function endTurn() {
  if (busy || duel.phase !== 'hero') return;
  act(duel.endHeroTurn());
}

async function startCampaign() {
  sfx.click();
  logLines = [];
  await act(duel.startCampaign());
}

document.getElementById('btn-start').addEventListener('click', startCampaign);
document.getElementById('btn-end').addEventListener('click', endTurn);
document.getElementById('btn-again').addEventListener('click', async () => {
  sfx.click();
  if (duel.phase === 'duel-won') await act(duel.nextDuel());
  else await startCampaign();
});

const help = document.getElementById('help');
function toggleHelp(force) {
  if (force === undefined) help.classList.toggle('hidden');
  else help.classList.toggle('hidden', !force);
}
document.getElementById('btn-help').addEventListener('click', () => toggleHelp());
document.getElementById('btn-help-close').addEventListener('click', () => toggleHelp(false));
const muteBtn = document.getElementById('btn-mute');
function flipMute() { muteBtn.textContent = toggleMute() ? '✕' : '♪'; }
muteBtn.addEventListener('click', flipMute);

addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'h') { toggleHelp(); return; }
  if (k === 'm') { flipMute(); return; }
  if (k === 'escape') { toggleHelp(false); return; }
  if (duel.phase === 'title' && (k === 'enter' || k === ' ')) { startCampaign(); return; }
  if ((duel.phase === 'won' || duel.phase === 'lost' || duel.phase === 'duel-won') && k === 'enter') {
    document.getElementById('btn-again').click();
    return;
  }
  if (k >= '1' && k <= '7') { onCardClick(Number(k) - 1); return; }
  if (k === ' ' || k === 'enter') { e.preventDefault(); endTurn(); }
});

// ---- screenshot staging: ?shot=title|cover|combo|win|loss -------------
// Deterministic mid-game states, rendered by the game's own code, so the
// maker's screenshots show real play (both hands, intent, statuses).
function stageShot(name) {
  if (name === 'title') return;
  duel.startCampaign();
  const give = (side, ids) => {
    side.hand = ids.map((id, i) => ({ uid: 9000 + i + (side === duel.foe ? 500 : 0), id, def: CARDS[id] }));
  };
  if (name === 'cover' || name === 'combo') {
    duel.hero.life = 21; duel.hero.block = 7; duel.hero.energy = 2;
    duel.hero.burn = 0; duel.hero.poison = 2;
    duel.foe.life = 14; duel.foe.block = 5; duel.foe.burn = 3; duel.foe.poison = 2;
    duel.turn = 4; duel.stats.turns = 4;
    duel.stats.damageDealt = 26; duel.stats.cardsPlayed = 9; duel.stats.combos = 1;
    give(duel.hero, ['fan', 'strike', 'guard', 'venom', 'surge']);
    give(duel.foe, ['slam', 'guard', 'dart', 'mend']);
    duel.playedThisTurn = name === 'combo'
      ? [{ def: CARDS.dart }, { def: CARDS.strike }, { def: CARDS.fan }]
      : [{ def: CARDS.dart }, { def: CARDS.strike }];
    duel.comboDone = name === 'combo';
    duel.planIntent();
    view.showScreen('battle');
    view.renderBattle(duel, onCardClick);
    view.setLog(name === 'combo'
      ? '💥 COMBO! Three cards in a turn: +4 damage and draw.'
      : 'You play 🔥 Ember Dart — Deal 4. Apply 2 Burn.');
    if (name === 'combo') {
      view.banner('COMBO! 💥');
      view.floater('foe', '-13', 'combo');
      view.burstOver('foe', '#ffb347', 46);
    } else {
      view.floater('foe', '-4', 'dmg');
      view.burstOver('foe', '#ff7a3c', 30);
    }
  } else if (name === 'win' || name === 'loss') {
    duel.stats = { damageDealt: 96, cardsPlayed: 34, combos: 5, turns: 17, duelsWon: name === 'win' ? 3 : 1 };
    duel.rivalIndex = name === 'win' ? 2 : 1;
    duel.rival = RIVALS[duel.rivalIndex];
    view.renderEnd(duel, name === 'win' ? 'won' : 'lost');
    view.showScreen('end');
    if (name === 'win') view.emberRain(160);
  }
}

view.renderLadder();
view.showScreen('title');
const shot = params.get('shot');
if (shot) stageShot(shot);

// Hooks for the headless bot / play-test harness.
window.__duel = duel;
window.__act = act;
window.__ready = true;
