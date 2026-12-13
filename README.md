# ashen-banner-tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/hayes-hue/ashen-banner-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/hayes-hue/ashen-banner-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Ashen Banner** — a turn-based tactics tale in two chapters. Six of the
company — captain, lancer, archer, mage, cleric and rider — hold a river
ford against the Ashen warband, then storm Bannerfall Keep at dusk to
bring down Warlord Morvain. Every round all units act fastest-first, so
the turn-order rail is the battle: read it, bait the riders, and bring
everyone home. Built for make.fun's "Make the best turn-based tactics
game" bounty ($100, 50 places, AI judges compare games pairwise by
screenshots and a source outline).

## The game

- **Initiative, not phases:** Kael the rider (SPD 11) moves before
  Wren the archer, who moves before the enemy riders — friend and foe
  interleaved in one readable order, acted units checked off.
- **A grid that argues back:** forests and hills grant defense and
  avoid, forts and villages heal each turn, rivers and keep walls
  channel the fight through a bridge and a gate. Blue tiles are where
  you can go, red where you can strike, and `D` paints the whole
  enemy danger zone.
- **Forecasts before steel:** click a foe and see damage, hit and crit
  both ways — weapon triangle (sword > axe > lance), bows effective
  against riders, ember magic striking resistance instead of armor,
  doubling when you outspeed by 4, counters, and a lethal warning.
- **Two chapters, one company:** rout the warband at the ford, rest and
  mend, then break the keep — a horn at round 3 sends enemy riders to
  the gate. Experience, levels, potions, guarding, undo-move, and a
  ranked victory screen (S/A/B/C) with the surviving roster.
- **An enemy that thinks:** the warband scores every destination and
  target — kills, wounded prey, your cleric, counter damage, cover —
  archers keep their distance, their cleric mends, and bosses hold
  their ground until you close in.
- Everything is painted in code — pine forests, the river, the keep,
  six distinct class silhouettes and a horned warlord. Sounds are tiny
  WebAudio synths. No images, no libraries, no network requests.

## Controls

- **Move:** click a blue tile (path preview follows the mouse)
- **Attack / heal:** click a marked foe or ally, read the forecast,
  click again (or the Strike button) to commit; `Esc` cancels
- **Buttons:** Attack, Guard (+3 DEF), Potion, Wait, Undo move
- **Keys:** arrows + `Enter` cursor play · `D` danger zone · `U` undo ·
  `E` wait · `G` guard · `Tab` inspect next unit · `H` field manual ·
  `M` sound

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Plain static files (`game/index.html` + `game/styles.css` + ES modules
under `game/src/`), playable offline in any desktop browser. No build
step, no dependencies. Add `?seed=7` for different dice, or
`?auto=1&fast=1` to watch the company fight itself.

## Screenshots

Deterministic scenes via `?shot=` (with `&seed=1`), each a real game
state:

| File | Scene |
| --- | --- |
| `screenshots/1-battle.jpg` | Chapter 1: Ilsa holds the bridge, move/attack ranges and the forecast vs Pell |
| `screenshots/2-combat.jpg` | Rowan crits Vex on the fort steps and levels up |
| `screenshots/3-keep.jpg` | Chapter 2 at dusk: gate reinforcements, danger zone, Morvain on the fort |
| `screenshots/4-victory.jpg` | Victory — rank S, the whole company standing |

## Entry

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` via the
vendored make.fun library (`vendor/makefun-game.ts`, unchanged):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=an8nvd7p&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
