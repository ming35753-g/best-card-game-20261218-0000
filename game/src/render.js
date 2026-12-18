// render.js — draws the duel: cards, bars, intent, floaters, particles.
// Reads engine state, never mutates it. Card elements are rebuilt each
// render; CSS animations give them deal/flip/hover motion.

import { FACTIONS, RIVALS, COMBO_AT } from './cards.js';

const $ = (id) => document.getElementById(id);

export function showScreen(name) {
  for (const s of ['title', 'battle', 'end']) {
    $('screen-' + s).classList.toggle('hidden', s !== name);
  }
}

export function renderLadder() {
  $('ladder').innerHTML = RIVALS.map((r, i) => `
    <div class="ladder-card">
      <div class="ladder-glyph">${r.glyph}</div>
      <div class="ladder-name">${r.name}</div>
      <div class="ladder-sub">${r.title}</div>
      <div class="ladder-life">♥ ${r.life}</div>
      ${i < RIVALS.length - 1 ? '<div class="ladder-arrow">➜</div>' : ''}
    </div>`).join('');
}

function cardEl(card, { mini = false, playable = false, intent = false, index = -1 } = {}) {
  const f = FACTIONS[card.def.faction];
  const el = document.createElement('div');
  el.className = 'card' + (mini ? ' mini' : '') + (playable ? ' playable' : '')
    + (intent ? ' intent-card' : '');
  el.style.setProperty('--hue', f.hue);
  el.style.setProperty('--deep', f.deep);
  el.dataset.index = index;
  el.dataset.uid = card.uid;
  el.innerHTML = `
    <div class="card-cost" title="Energy cost">${card.def.cost}</div>
    <div class="card-faction" title="${f.name}">${f.glyph}</div>
    <div class="card-name">${card.def.name}</div>
    <div class="card-icon">${card.def.icon}</div>
    <div class="card-text">${card.def.text}</div>
    ${index >= 0 && !mini ? `<div class="card-key">${index + 1}</div>` : ''}
    ${intent ? '<div class="intent-tag">INTENT</div>' : ''}`;
  return el;
}

function badges(side) {
  const out = [];
  if (side.block > 0) out.push(`<span class="badge block-badge">🛡 ${side.block}</span>`);
  if (side.burn > 0) out.push(`<span class="badge burn-badge">🔥 ${side.burn}</span>`);
  if (side.poison > 0) out.push(`<span class="badge poison-badge">☠ ${side.poison}</span>`);
  return out.join('');
}

function intentHtml(duel) {
  const it = duel.intent || { dmg: 0, block: 0, burn: 0, poison: 0, heal: 0 };
  const parts = [];
  if (it.dmg) parts.push(`<span class="intent-dmg">⚔ ${it.dmg}</span>`);
  if (it.block) parts.push(`<span class="intent-block">🛡 ${it.block}</span>`);
  if (it.burn) parts.push(`<span class="intent-burn">🔥 ${it.burn}</span>`);
  if (it.poison) parts.push(`<span class="intent-poison">☠ ${it.poison}</span>`);
  if (it.heal) parts.push(`<span class="intent-heal">✚ ${it.heal}</span>`);
  if (!parts.length) parts.push('<span class="intent-idle">💤 holding</span>');
  return `<div class="intent-label">NEXT MOVE</div><div class="intent-parts">${parts.join('')}</div>`;
}

export function renderBattle(duel, onCardClick) {
  const { hero, foe, rival } = duel;
  $('foe-name').textContent = rival.name;
  $('foe-title').textContent = rival.title;
  $('foe-portrait').textContent = rival.glyph;
  setLife('foe', foe);
  setLife('hero', hero);
  $('foe-badges').innerHTML = badges(foe);
  $('hero-badges').innerHTML = badges(hero);
  $('intent').innerHTML = intentHtml(duel);
  $('foe-piles').innerHTML = `Deck ${foe.deck.length}<br>Discard ${foe.discard.length}`;
  $('hero-piles').innerHTML = `Deck ${hero.deck.length}<br>Discard ${hero.discard.length}`;
  $('energy').innerHTML = '<span class="energy-label">ENERGY</span>' +
    Array.from({ length: Math.max(3, hero.energy) }, (_, i) =>
      `<span class="pip${i < hero.energy ? ' full' : ''}">◆</span>`).join('');
  $('score').innerHTML = `SCORE <b>${duel.score()}</b><br><small>duel ${duel.rivalIndex + 1}/3 · turn ${duel.turn}</small>`;
  $('btn-end').disabled = duel.phase !== 'hero';

  const played = duel.playedThisTurn.length;
  $('combo-meter').innerHTML = duel.phase === 'hero'
    ? Array.from({ length: COMBO_AT }, (_, i) =>
        `<span class="combo-dot${i < played ? ' lit' : ''}"></span>`).join('') +
      `<span class="combo-label">${duel.comboDone ? 'COMBO! +4 & draw'
        : `play ${COMBO_AT} cards = Combo`}</span>`
    : '';

  const foeHand = $('foe-hand');
  foeHand.innerHTML = '';
  const intentUids = new Set((duel.intentCards || []).map((c) => c.uid));
  foe.hand.forEach((card, i) => {
    const el = cardEl(card, { mini: true, intent: intentUids.has(card.uid) });
    el.style.animationDelay = `${i * 60}ms`;
    foeHand.appendChild(el);
  });

  const heroHand = $('hero-hand');
  heroHand.innerHTML = '';
  hero.hand.forEach((card, i) => {
    const playable = duel.canPlay(i);
    const el = cardEl(card, { playable, index: i });
    el.style.animationDelay = `${i * 70}ms`;
    if (!playable && duel.phase === 'hero') el.classList.add('unaffordable');
    el.addEventListener('click', () => onCardClick(i));
    heroHand.appendChild(el);
  });
}

function setLife(who, side) {
  const pct = Math.max(0, (side.life / side.maxLife) * 100);
  $(who + '-life-fill').style.width = pct + '%';
  $(who + '-life-text').textContent = `♥ ${side.life} / ${side.maxLife}`;
}

export function setLog(text) { $('log').textContent = text; }

export function banner(text, cls = '') {
  const b = $('turn-banner');
  b.textContent = text;
  b.className = 'turn-banner show ' + cls;
  $('log').style.opacity = '0';           // banner owns the table middle
  clearTimeout(banner._t);
  banner._t = setTimeout(() => {
    b.classList.remove('show');
    $('log').style.opacity = '1';
  }, 1100);
}

// Floating combat text anchored over a duelist's bar.
export function floater(who, text, cls) {
  const anchor = $(who === 'hero' ? 'hero-bar' : 'foe-bar');
  const r = anchor.getBoundingClientRect();
  const stage = $('stage').getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'floater ' + cls;
  el.textContent = text;
  el.style.left = (r.left - stage.left + r.width * (0.35 + Math.random() * 0.3)) + 'px';
  el.style.top = (r.top - stage.top + r.height * 1.12) + 'px';
  $('stage').appendChild(el);
  setTimeout(() => el.remove(), 1250);
}

export function shake(who) {
  const el = $(who === 'hero' ? 'hero-bar' : 'foe-bar');
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
}

export function flashCard(uid) {
  const el = document.querySelector(`.card[data-uid="${uid}"]`);
  if (el) el.classList.add('played-flash');
}

export function renderEnd(duel, kind) {
  const s = duel.stats;
  const art = $('end-art'), title = $('end-title'), text = $('end-text');
  if (kind === 'won') {
    art.textContent = '♛'; art.className = 'end-art win';
    title.textContent = 'CHAMPION OF THE EMBERFALL';
    text.textContent = 'The Ashen King kneels in his own ashes. All three rivals beaten — the duel is yours.';
  } else if (kind === 'duel-won') {
    art.textContent = duel.rival.glyph; art.className = 'end-art win';
    title.textContent = `${duel.rival.name} defeated!`;
    text.textContent = `You recover 8 life. Next: ${RIVALS[duel.rivalIndex + 1].name} — ${RIVALS[duel.rivalIndex + 1].title}.`;
  } else {
    art.textContent = '☠'; art.className = 'end-art lose';
    title.textContent = 'THE EMBERS GO OUT';
    text.textContent = `${duel.rival.name} stands over you. Read the intent, guard the big hits, and try again.`;
  }
  $('end-stats').innerHTML = [
    ['Score', duel.score()], ['Damage dealt', s.damageDealt],
    ['Cards played', s.cardsPlayed], ['Combos', s.combos],
    ['Turns', s.turns], ['Duels won', `${s.duelsWon} / 3`],
  ].map(([k, v]) => `<div class="stat"><b>${v}</b><span>${k}</span></div>`).join('');
  $('btn-again').textContent = kind === 'duel-won' ? '⚔ Next duel' : '↻ Duel again';
}

// ---- ember particles on the overlay canvas ---------------------------
const canvas = () => $('fx');
let particles = [];
let raf = null;

export function burst(x, y, color, n = 26, speed = 3.2) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.7) * speed;
    particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.2,
      life: 1, decay: 0.012 + Math.random() * 0.02,
      size: 2 + Math.random() * 3.5, color,
    });
  }
  if (!raf) tickParticles();
}

export function emberRain(n = 140) {
  for (let i = 0; i < n; i++) {
    particles.push({
      x: Math.random() * 1280, y: -10 - Math.random() * 60 + (i % 5) * 70,
      vx: (Math.random() - 0.5) * 0.8, vy: 1 + Math.random() * 2.2,
      life: 1, decay: 0.004 + Math.random() * 0.006,
      size: 2 + Math.random() * 4,
      color: ['#ffb347', '#ff7a3c', '#ffd97a', '#ff5a3c'][i % 4],
    });
  }
  if (!raf) tickParticles();
}

function tickParticles() {
  const c = canvas();
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  particles = particles.filter((p) => p.life > 0);
  for (const p of particles) {
    p.x += p.vx; p.y += p.vy; p.vy += 0.045; p.life -= p.decay;
    g.globalAlpha = Math.max(0, p.life);
    g.fillStyle = p.color;
    g.beginPath();
    g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  raf = particles.length ? requestAnimationFrame(tickParticles) : null;
  if (!raf) g.clearRect(0, 0, c.width, c.height);
}

export function burstOver(who, color, n) {
  const r = $(who === 'hero' ? 'hero-bar' : 'foe-bar').getBoundingClientRect();
  const s = $('stage').getBoundingClientRect();
  burst(r.left - s.left + r.width / 2, r.top - s.top + r.height / 2, color, n);
}
