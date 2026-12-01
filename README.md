# Tideborn Isle — Survive the Shore

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/fikrichn/tideborn-isle/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/fikrichn/tideborn-isle/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Washed ashore on a small tropical island. Gather, build, eat — and mind the dark.**

An original 2D survival game for the make.fun *best survival game* bounty.
Pure canvas 2D and Web Audio synthesis: no libraries, no assets, no network.
You are a castaway on the shore of a tiny island with a full day-night cycle:

- **Gather** — chop palms for wood, chip stone from boulders, strip fibre
  from grass tufts, pick berries, and fish the ripples at the water's edge.
- **Craft and build** — a campfire (warmth, healing, light), a lean-to
  shelter, a spear, and a torch, from what the island gives you.
- **Eat or weaken** — hunger drains all day; berries and fish keep you
  standing, and an empty belly starts eating your health instead.
- **Survive the night** — shore crabs snap at you by day, but the stalkers
  that come out after dark are faster, hit harder, and hate the light.
  Fire is safety: campfires and torches push them back.
- **Win** — raise a shelter and live to see the dawn of Day 3.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move |
| Hold **E** (or hold mouse) near a node | Gather |
| Click | Attack toward the pointer |
| **1** campfire · **2** shelter · **3** spear · **4** torch | Craft / place |
| **5** eat berries · **6** eat fish | Eat |
| **P** / Esc | Pause |
| Space / click | Start, restart |

## Play

Open `game/index.html` in a desktop browser — or serve the folder:

```sh
node serve.ts   # then http://localhost:8080
```

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

The game is deterministic: the same seed grows the same island, every time.
