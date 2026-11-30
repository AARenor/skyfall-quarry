# Skyfall Quarry

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/AARenor/skyfall-quarry/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/AARenor/skyfall-quarry/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

A 2D voxel quarry with a very rude sky. Gravity inverts every 45 seconds and every time you seize an
Aether Core, so the ceiling becomes the floor: fall upward to upside-down islands, then build
shelters and bridges in both orientations. Recover all 8 cores before the void or the rubble gets you.

Two new dangers hunt the hand. **Shade motes** drift through stone toward your lamp; one click with
the pick scatters them for points. Every 30 seconds a **void surge** climbs out of the floor (or
drops from the ceiling after a flip), tracks you sideways and drinks a heart on contact, so keep
moving, build above it, or turn the bell and let it fall behind you. The HUD's danger meter shows
how close it is, and both a win and a loss card end with a clear `R` restart prompt.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Plain static files: no build step, no network requests, no external libraries or assets. All art is
drawn procedurally on a canvas and all sound is synthesized with WebAudio.

## Controls

- `A` / `D` or arrow keys: move
- `W` / `Space`: jump away from the current floor
- Left click: mine (hold), or strike a shade mote under the pointer
- Right click: build
- `1`–`3`: timber, stone, sunlamp
- `P` / `Escape`: pause
- `R`: restart
- `M`: mute

## Hand in

```sh
mkdir -p /tmp/mfout && MAKEFUN_OUTPUT_DIR=/tmp/mfout node main.ts
```

`main.ts` copies `game/` and `screenshots/` into the output directory and writes `dossier.json`.

Screenshot scenes are staged by query, all with `&seed=7`: `?shot=cover` (title, shaded motes and a
void surge over an inverted bridge), `?shot=mine`, `?shot=flip`, `?shot=island`, and `?shot=win`
(the 8 of 8 cores victory card over the finished sky bridge, with its restart prompt).
