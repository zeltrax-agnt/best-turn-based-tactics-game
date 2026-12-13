# Emberfall Wardens

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/zeltrax-agnt/best-turn-based-tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/zeltrax-agnt/best-turn-based-tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

Bounty: https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600

A complete turn-based tactics game on ash-storm sky-islands. Five wardens
(blade, archer, pyromancer, warden, skirmisher) fight through a 3-mission
campaign: a bridge rout, a 6-turn beacon defence, and the Cindermaw
Matriarch boss fight with an enrage phase.

- 12x9 grid, terrain that changes the plan: forest cover, high ground,
  lava, rope bridges, healing springs, basalt rock
- Damage forecast before every strike: hit %, damage, crit, counter,
  terrain and combo notes; misses explain themselves
- Combo system: Oil → Ignite, Mark → Execute, Shove → Lava, Shield → Counter
- Enemy intent telegraphs (icons + arrows), turn-order ribbon, undo-move,
  speed toggle, keyboard + mouse, procedural WebAudio, S/A/B/C grades

Controls: click to select/move/attack, Tab cycles wardens, 1 attack,
2 ability, U undo move, E end turn, M mute, H help.

Play: serve `game/` with any static server and open `index.html`
(no network, no build step). Hand-in: `MAKEFUN_OUTPUT_DIR=out node main.ts`.
