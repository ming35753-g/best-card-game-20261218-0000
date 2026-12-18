// engine.js — rules and state for Emberfall Duel. No DOM here:
// every action mutates state and returns a list of events the
// renderer and sound synth replay (damage numbers, shakes, log lines).

import {
  CARDS, HERO_DECK, RIVALS, HERO_LIFE, HERO_ENERGY, HAND_OPENING,
  HAND_MAX, HEAL_BETWEEN_DUELS, COMBO_AT, COMBO_DAMAGE, RESONANCE_BONUS,
} from './cards.js';

// Small seeded RNG so a duel can be replayed exactly (screenshot staging
// and the headless bot both rely on this).
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shuffled(ids, rng) {
  const deck = ids.slice();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

let uid = 1;
const inst = (id) => ({ uid: uid++, id, def: CARDS[id] });

function makeSide(life, deckIds, rng) {
  return {
    life, maxLife: life, block: 0, burn: 0, poison: 0, energy: 0,
    deck: shuffled(deckIds, rng).map(inst), hand: [], discard: [],
  };
}

export class Duel {
  constructor(seed = (Math.random() * 1e9) | 0) {
    this.rng = makeRng(seed);
    this.rivalIndex = 0;
    this.heroLife = HERO_LIFE;
    this.stats = { damageDealt: 0, cardsPlayed: 0, combos: 0, turns: 0, duelsWon: 0 };
    this.phase = 'title';           // title | hero | foe | duel-won | won | lost
    this.log = [];
  }

  startCampaign() {
    this.rivalIndex = 0;
    this.heroLife = HERO_LIFE;
    this.stats = { damageDealt: 0, cardsPlayed: 0, combos: 0, turns: 0, duelsWon: 0 };
    return this.startDuel();
  }

  startDuel() {
    const rival = RIVALS[this.rivalIndex];
    this.rival = rival;
    this.hero = makeSide(this.heroLife, HERO_DECK, this.rng);
    this.hero.maxLife = HERO_LIFE;
    this.foe = makeSide(rival.life, rival.deck, this.rng);
    this.turn = 0;
    this.playedThisTurn = [];
    this.comboDone = false;
    const events = [{ type: 'duel-start', rival }];
    this.draw(this.hero, HAND_OPENING, events, 'hero');
    this.draw(this.foe, HAND_OPENING, events, 'foe');
    events.push(...this.beginHeroTurn());
    return events;
  }

  draw(side, n, events, who) {
    for (let i = 0; i < n; i++) {
      if (side.hand.length >= HAND_MAX) break;
      if (!side.deck.length) {
        if (!side.discard.length) break;
        side.deck = shuffled(side.discard.map((c) => c.id), this.rng).map(inst);
        side.discard = [];
        events.push({ type: 'reshuffle', who });
      }
      const card = side.deck.pop();
      side.hand.push(card);
      events.push({ type: 'draw', who, card });
    }
  }

  // ---- turn structure -------------------------------------------------
  beginHeroTurn() {
    const events = [];
    this.phase = 'hero';
    this.turn++;
    this.stats.turns++;
    this.playedThisTurn = [];
    this.comboDone = false;
    this.hero.block = 0;
    this.hero.energy = HERO_ENERGY;
    events.push(...this.tickStatuses(this.hero, 'hero'));
    if (this.checkEnd(events)) return events;      // poison finished someone
    if (this.turn > 1) this.draw(this.hero, 1, events, 'hero');
    this.planIntent();
    events.push({ type: 'hero-turn', turn: this.turn });
    return events;
  }

  endHeroTurn() {
    if (this.phase !== 'hero') return [];
    const events = [{ type: 'foe-turn' }];
    this.phase = 'foe';
    events.push(...this.tickBurn(this.foe, 'foe'));
    if (this.checkEnd(events)) return events;
    this.foe.block = 0;
    this.foe.energy = this.rival.energy;
    events.push(...this.tickStatuses(this.foe, 'foe'));
    if (this.checkEnd(events)) return events;
    if (this.turn > 1 || this.foe.hand.length < HAND_OPENING) {
      this.draw(this.foe, 1, events, 'foe');
    }
    // The rival plays exactly the intent it telegraphed — readable,
    // counterable, and never a surprise. Cards it could not afford
    // after a Focus-less draw simply stay in hand.
    for (const card of this.intentCards.slice()) {
      if (this.foe.life <= 0 || this.hero.life <= 0) break;
      const at = this.foe.hand.findIndex((c) => c.uid === card.uid);
      if (at < 0 || card.def.cost > this.foe.energy) continue;
      events.push(...this.playCard('foe', at));
    }
    if (this.checkEnd(events)) return events;
    events.push(...this.tickBurn(this.hero, 'hero'));
    if (this.checkEnd(events)) return events;
    events.push(...this.beginHeroTurn());
    return events;
  }

  // Poison ticks at the start of the owner's turn, then fades by one.
  tickStatuses(side, who) {
    const events = [];
    if (side.poison > 0) {
      events.push(...this.hurt(who, side.poison, 'poison', true));
      side.poison = Math.max(0, side.poison - 1);
    }
    return events;   // caller runs checkEnd — one place decides endings
  }

  // Burn ticks at the end of the owner's turn, then fades by one.
  tickBurn(side, who) {
    if (side.burn <= 0) return [];
    const events = this.hurt(who, side.burn, 'burn', true);
    side.burn = Math.max(0, side.burn - 1);
    return events;
  }

  // ---- playing cards --------------------------------------------------
  canPlay(index) {
    const card = this.hero.hand[index];
    return this.phase === 'hero' && card && card.def.cost <= this.hero.energy;
  }

  playHeroCard(index) {
    if (!this.canPlay(index)) return [];
    return this.playCard('hero', index);
  }

  playCard(who, index) {
    const side = who === 'hero' ? this.hero : this.foe;
    const other = who === 'hero' ? this.foe : this.hero;
    const otherWho = who === 'hero' ? 'foe' : 'hero';
    const [card] = side.hand.splice(index, 1);
    side.energy -= card.def.cost;
    const fx = card.def.fx;
    const events = [{ type: 'play', who, card }];

    // Resonance: second card of a faction this turn hits harder.
    let bonus = 0;
    if (who === 'hero') {
      this.stats.cardsPlayed++;
      const sameFaction = this.playedThisTurn
        .filter((c) => c.def.faction === card.def.faction).length;
      if (sameFaction === 1) {
        bonus = RESONANCE_BONUS;
        events.push({ type: 'resonance', faction: card.def.faction });
      }
      this.playedThisTurn.push(card);
    }

    let dmg = (fx.dmg || 0) + (fx.dmg ? bonus : 0);
    if (fx.cashBurn) dmg += fx.cashBurn * other.burn + bonus;
    if (fx.cashPoison) dmg += fx.cashPoison * other.poison + bonus;
    if (dmg > 0) events.push(...this.hurt(otherWho, dmg, 'hit'));
    if (fx.block) {
      side.block += fx.block + bonus;
      events.push({ type: 'block', who, amount: fx.block + bonus });
    }
    if (fx.heal) {
      const healed = Math.min(fx.heal + bonus, side.maxLife - side.life);
      side.life += healed;
      events.push({ type: 'heal', who, amount: healed });
    }
    if (fx.burn) { other.burn += fx.burn; events.push({ type: 'status', who: otherWho, kind: 'burn', stacks: other.burn }); }
    if (fx.poison) { other.poison += fx.poison; events.push({ type: 'status', who: otherWho, kind: 'poison', stacks: other.poison }); }
    if (fx.energy) { side.energy += fx.energy; events.push({ type: 'energy', who, amount: fx.energy }); }
    if (fx.draw) this.draw(side, fx.draw, events, who);
    if (!fx.exhaust) side.discard.push(card);

    // Combo: the third card in a hero turn bursts and draws.
    if (who === 'hero' && !this.comboDone &&
        this.playedThisTurn.length >= COMBO_AT && this.foe.life > 0) {
      this.comboDone = true;
      this.stats.combos++;
      events.push({ type: 'combo' });
      events.push(...this.hurt('foe', COMBO_DAMAGE, 'combo'));
      this.draw(this.hero, 1, events, 'hero');
    }
    this.checkEnd(events);
    if (who === 'hero' && this.phase === 'hero') this.planIntent();
    return events;
  }

  hurt(who, amount, kind, ignoresBlock = false) {
    const side = who === 'hero' ? this.hero : this.foe;
    let through = amount;
    if (!ignoresBlock && side.block > 0) {
      const absorbed = Math.min(side.block, through);
      side.block -= absorbed;
      through -= absorbed;
      if (absorbed > 0 && through === 0) {
        return [{ type: 'blocked', who, amount: absorbed }];
      }
    }
    side.life = Math.max(0, side.life - through);
    if (who === 'foe') this.stats.damageDealt += through;
    return [{ type: 'damage', who, amount: through, kind, blocked: amount - through }];
  }

  checkEnd(events) {
    if (this.hero.life <= 0 && this.phase !== 'lost') {
      this.phase = 'lost';
      events.push({ type: 'lost', rival: this.rival });
      return true;
    }
    if (this.foe.life <= 0 && this.phase !== 'duel-won' && this.phase !== 'won') {
      this.stats.duelsWon++;
      if (this.rivalIndex >= RIVALS.length - 1) {
        this.phase = 'won';
        events.push({ type: 'won' });
      } else {
        this.phase = 'duel-won';
        events.push({ type: 'duel-won', rival: this.rival });
      }
      return true;
    }
    return false;
  }

  nextDuel() {
    this.heroLife = Math.min(HERO_LIFE, this.hero.life + HEAL_BETWEEN_DUELS);
    this.rivalIndex++;
    return this.startDuel();
  }

  // ---- rival AI: choose next turn's plays now, show them as intent ---
  planIntent() {
    const foe = this.foe;
    let energy = this.rival.energy;
    const hand = foe.hand.slice();
    const chosen = [];
    const score = (card) => {
      const fx = card.def.fx;
      let s = (fx.dmg || 0) * (0.6 + this.rival.temper);
      s += (fx.burn || 0) * 1.6 + (fx.poison || 0) * 1.4;
      if (fx.cashBurn) s += fx.cashBurn * this.hero.burn;
      if (fx.cashPoison) s += fx.cashPoison * this.hero.poison;
      const hurt = foe.maxLife - foe.life;
      s += (fx.block || 0) * (hurt > 8 ? 0.75 : 0.35);
      s += Math.min(fx.heal || 0, hurt) * 0.9;
      s += (fx.draw || 0) * 1.2 + (fx.energy || 0) * 1.5;
      if ((fx.dmg || 0) >= this.hero.life + this.hero.block) s += 100; // lethal
      return s / (card.def.cost + 0.6);
    };
    for (;;) {
      const affordable = hand.filter((c) => c.def.cost <= energy && !chosen.includes(c));
      if (!affordable.length) break;
      affordable.sort((a, b) => score(b) - score(a));
      const pick = affordable[0];
      if (score(pick) < 0.8 && chosen.length) break;   // hold weak cards
      chosen.push(pick);
      energy -= pick.def.cost;
      if (pick.def.fx.energy) energy += pick.def.fx.energy;
      if (chosen.length >= 3) break;
    }
    this.intentCards = chosen;
    // Summarise for the intent banner: total incoming damage / block / status.
    const sum = { dmg: 0, block: 0, burn: 0, poison: 0, heal: 0 };
    for (const c of chosen) {
      const fx = c.def.fx;
      sum.dmg += fx.dmg || 0;
      if (fx.cashBurn) sum.dmg += fx.cashBurn * this.hero.burn;
      if (fx.cashPoison) sum.dmg += fx.cashPoison * this.hero.poison;
      sum.block += fx.block || 0;
      sum.burn += fx.burn || 0;
      sum.poison += fx.poison || 0;
      sum.heal += fx.heal || 0;
    }
    this.intent = sum;
    return sum;
  }

  score() {
    return this.stats.damageDealt * 10 + this.stats.combos * 25 +
      this.stats.duelsWon * 150 + Math.max(0, 60 - this.stats.turns) * 2;
  }
}
