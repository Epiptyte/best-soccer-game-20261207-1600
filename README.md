# Strikers' Cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Epiptyte/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Epiptyte/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete 5-a-side soccer game that runs from static files in any desktop
browser — no build step, no network requests, no assets to download. Every
sound is synthesised live with WebAudio and every pixel is drawn on canvas.

**Amber Foxes vs Teal Sharks.** Two 60-second halves, a scoreboard and a
clock, goals, a crowd that erupts, and a full-time screen.

## How to play

Serve `game/` with any static server and open `game/index.html`:

```sh
python3 -m http.server 8080 --directory game
```

or, from the repository root, `node serve.ts` if you have the kit's server.

| Key | Action |
| --- | --- |
| WASD / Arrows | Move the ringed player |
| Shift | Sprint (drains stamina) |
| J / Space | Pass to a teammate in your facing direction |
| K (hold, release) | Shoot — hold longer for a harder, rising shot |
| Mouse click | Shoot toward the click |
| Enter | Kick off / play again |
| P | Pause |
| M | Mute |

## What rewards good play

- **Passing:** a pass leads its receiver, so pass into space ahead of a
  runner rather than at their feet.
- **Pressing:** get tight on the carrier and the ball is yours; stand off
  and they will carry it up the pitch.
- **Shooting:** a charged shot rises over the keeper, but a tired player
  shoots weaker — sprint less, shoot better.
- **Stamina:** sprinting drains the bar; it refills when you jog. A
  player under 35 stamina shows a ring, under 18 it turns red.

## Layout

- `game/index.html` — the page, nothing but a canvas and one module script
- `game/src/config.js` — every tunable number (pitch, teams, stamina, ball)
- `game/src/input.js` — keyboard + mouse state
- `game/src/audio.js` — synthesised sounds (kick, whistle, crowd, post)
- `game/src/physics.js` — ball motion, friction, posts, goal detection
- `game/src/ai.js` — teammate support runs, pressing, goalkeeper
- `game/src/world.js` — the match: clock, possession, goals, restarts
- `game/src/render.js` — pitch, players, ball, crowd, scoreboard, screens
- `game/src/main.js` — the loop and the debug hooks used for screenshots

## Handing it in

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` (or
`$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with `buildDossier` from
`vendor/makefun-game.ts`.

## License

MIT — see `LICENSE`.
