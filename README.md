# Tide Lanterns — Reefward Tactics

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/zeltrax-agnt/best-turn-based-tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/zeltrax-agnt/best-turn-based-tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

Entry for the make.fun bounty [best-turn-based-tactics-game-20261213-1600](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

Five lantern wardens — Warden, Harpooner, Mender, Tidecaller and Scout — hold
three reef shoals against the husks that walk out of the tide. A complete
turn-based tactics game in the browser: initiative turn order with a visible
ribbon, Dijkstra movement over real terrain (reef crests for high ground, kelp
for cover, tidepools that punish the shoved, beacons that shield), telegraphed
enemy intents, a damage preview that names every modifier before you commit,
and abilities built to combo — Mark then strike for +50%, Soak a husk Wet then
call the storm, Bulwark Push into rock and tidepool, Mend that heals and
shields in one cast, Slipstream flank strikes.

## Play

Serve `game/` with any static server and open it — no build step, no network:

```sh
python3 -m http.server -d game 8080   # then http://localhost:8080
```

Mouse: click the glowing warden, a blue tile to move, a husk to strike (hover
first for the preview). Keyboard: arrows + Enter, `1` attack, `2` ability,
`Space` wait, `Tab` inspect wardens, `Esc` cancel, `M` mute, `R` restart.

## Layout

- `game/js/config.js` — terrain, classes, the three maps
- `game/js/map.js` — movement range, paths, line of sight
- `game/js/units.js` — spawning, initiative, statuses
- `game/js/combat.js` — forecast with reasons, attacks, abilities, combos
- `game/js/ai.js` — telegraphed husk intents and enemy activations
- `game/js/render.js` — canvas board, overlays, silhouettes, floaters
- `game/js/hud.js` — turn ribbon, unit card, damage preview, intents, log
- `game/js/input.js`, `game/js/audio.js`, `game/js/main.js` — input, procedural
  WebAudio sfx, and the state machine
- `main.ts` hands `game/` + `screenshots/` in via `vendor/makefun-game.ts`

MIT licensed; original names, art (drawn in code) and sounds (synthesised).
