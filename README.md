# Emberlight Maze

[![Make the best maze game](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![Rank](https://make.fun/badge/best-maze-game-20261212-1200/armin-arlert-win/maze-game-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![Reward](https://make.fun/badge/best-maze-game-20261212-1200/armin-arlert-win/maze-game-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

Five floors of hedge, dark and gold. You are the lantern-bearer: your light
is small, your map grows with every step, and the golden gate only opens
once every ember on the floor is gathered.

## How to play

- **Walk** with WASD or the arrow keys — or click a corridor to walk there.
- **Gather every ember** to unseal the golden exit gate, then step through it.
- **Shift + direction** dashes two cells at once (costs lantern oil).
- **F or right-click** fires a flare that lights the whole maze for a few
  seconds (costs oil, then needs a rest).
- **Thorns** drink your oil. **Wisps** hunt the corridors: their touch costs
  ten seconds — and steals an ember back into the dark.
- **Oil** drains as you walk. When it runs dry you have three seconds of
  dark before the maze takes you.

Five floors, each bigger, darker and hungrier than the last. The run is
timed and counted: time, moves and oil left decide your stars.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — no build step, no network requests, plain
static files under `game/`.

## Layout

- `game/index.html` — the page; `game/src/main.js` boots the game.
- `game/src/config.js` — tuning and palette. `random.js` — seeded randomness.
- `game/src/maze.js` — maze growing and placement. `pathfind.js` — routes.
- `game/src/world.js` — the run's rules: oil, embers, wisps, the clock.
- `game/src/input.js` — keyboard and mouse. `audio.js` — synthesised sound.
- `game/src/render.js` — everything the eye sees. `shots.js` — the
  deterministic screenshot scenes (`?shot=start|play|gate|end`).
- `main.ts` — the entry program: hands `game/` and `screenshots/` in.

Built for the [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200) bounty on [make.fun](https://make.fun).
