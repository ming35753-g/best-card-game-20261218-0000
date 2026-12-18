# Emberfall Duel

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/ming35753-g/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/ming35753-g/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

An **open-hand card duel** for the browser. Your rival's cards lie face-up
on the table and their next move is telegraphed as glowing INTENT cards —
every turn is a decision: race the damage, guard the big hit, or set up a
burn/poison cash-in. Beat three escalating rivals: Bram the Brute,
Sister Vex, and the Ashen King.

## How to play

- **Energy:** 3 per turn. Cards cost the number in their corner orb.
  Click a card or press `1`–`7`; `Space` ends your turn; `H` help; `M` mute.
- **Block** 🛡 absorbs damage, then fades at the start of your next turn.
- **Burn** 🔥 / **Poison** ☠ tick each turn; *Fan the Flames* and
  *Venom Bloom* cash the stacks in for burst damage.
- **Resonance:** the second card of a faction (▲ Ember, ● Tide, ◆ Thorn,
  ■ Gloom) in one turn hits harder. **Combo:** three cards in a turn
  bursts for +4 damage and draws a card.
- You recover 8 life between duels. Lose once and the embers go out.

## Run it

Static files, no build step, no network:

```sh
cd game && python3 -m http.server 8080   # then open http://localhost:8080
```

Hand-in (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — screens and table markup
- `game/style.css` — table, cards, animations
- `game/src/cards.js` — card pool, factions, rivals (pure data)
- `game/src/engine.js` — rules, turn structure, rival AI + intent planning
- `game/src/render.js` — DOM rendering, floaters, ember particles
- `game/src/audio.js` — WebAudio synth sound effects (no assets)
- `game/src/main.js` — boot, keyboard/mouse input, event playback
- `main.ts` — make.fun hand-in program
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

MIT licensed. All names, art (CSS/emoji glyphs) and sounds (synthesised)
are original to this entry.
