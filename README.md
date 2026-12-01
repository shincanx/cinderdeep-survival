# cinderdeep-survival

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/shincanx/cinderdeep-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/shincanx/cinderdeep-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**CINDERDEEP** — a side-view cave survival game. You are a miner trapped at
the bottom of a collapsed shaft, and the sun only reaches you as one thin
beam of light. Mine iron ore, light crystals, glowcap mushrooms, old timber
and loose stone; build torches, platforms and a cookfire; then raise the
three-segment lift and ride it up the light shaft to the surface. At night
the cave crawlers come out of the dark — and they hate the light, so every
torch you raise is a small piece of the day you carry with you.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network
requests — the whole game is static files under `game/`.

## How to play

- **A/D or arrows** move · **W / Space** jump · **mouse click** (or Space)
  swings the pickaxe to mine and fight · **E** eats the best food, cooks
  beside a cookfire, or rides the lift · **1–4** build · **P / Esc** pause ·
  **M** mute.
- **Gather:** iron ore veins, light crystals (2 brighten your helmet lamp),
  glowcap mushrooms (food, regrows each dawn), old timber, loose stone.
- **Build:** torch (2 wood, light that crawlers fear), platform (3 wood,
  climb higher), cookfire (4 stone + 2 wood, cooks mushrooms into hearty
  meals), lift segment (3 ore + 3 wood, 3 segments to escape).
- **Survive:** hunger drains constantly — eat mushrooms or cooked meals;
  starvation drains health. Crawlers hunt at night but will not enter
  torchlight or lamplight, and your pickaxe beats them back. Win by
  completing the lift and riding it to the surface.

## Layout

- `game/` — the game: `index.html` plus `src/` (one file per job: config,
  seeded RNG, synthesized audio, input, cave + light shaft, miner +
  crawlers, renderer with the darkness-and-light pass, staged screenshot
  scenes, game loop and rules — including a scripted `?selftest=1`
  play-test that drives the real game).
- `screenshots/` — four real renders of the game running in Chrome.
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?ref=jwvw22pf&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
