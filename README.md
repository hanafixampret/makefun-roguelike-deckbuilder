# Emberfall Reliquary

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/hanafixampret/makefun-roguelike-deckbuilder/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/hanafixampret/makefun-roguelike-deckbuilder/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

A complete roguelike deckbuilder that runs offline in a desktop browser, built for the
[make.fun best roguelike deckbuilder game bounty](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600).
You are the Lantern Keeper descending a flooded chapel: pick a path across a branching map of
battle, elite, rest, shop, event and treasure rooms, fight with a hand of cards and 3 energy a
turn, read every enemy's intent before it strikes, draft a new card after each victory, and ring
the drowned bell at the bottom — or fall trying.

## How to play

- **Mouse:** click a card, then click an enemy to aim it (self and area cards play at once).
  Click **End Turn** when your energy is spent. Click a glowing room on the map to travel.
- **Keyboard:** `1`–`9` select a card, `←`/`→` choose a target, `Enter` plays, `Space` ends
  the turn, `Esc` cancels, `D` views your deck, `M` toggles sound.
- **Kindling:** burn stacks on an enemy tick for damage each turn and make your fire cards hit
  harder. **Bells:** every third card you play in a turn rings the chapel bell for bonus damage
  to all enemies. Enemies show their next move above their heads — block, burn or kill them
  before it lands.
- After each fight, draft 1 of 3 cards (or skip). Spend gold in shops, rest to heal or upgrade
  a card, collect relics and potions, and beat the boss on the last floor to win the run.
  Every run is seeded: type a seed on the title screen to replay the same chapel.

## Run it

Static files, no build step, no network requests. Serve `game/` with any static server, or:

```sh
node serve.ts        # then open http://localhost:8080
```

`main.ts` hands the entry in: it copies `game/` and `screenshots/` to `/output` (or
`MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.

## Layout

- `game/index.html` — the page; loads `game/style.css` and `game/src/game.js`
- `game/src/cards.js` — heroes, the card pool, relics and potions
- `game/src/enemies.js` — enemy roster, intents and encounters
- `game/src/mapgen.js` — the branching room map for a run
- `game/src/game.js` — run state, combat engine, rendering, input, sound
- `screenshots/` — real renders of the game in a browser
