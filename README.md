# TURBO APEX — 3 Tracks, 12 Cars, 3 Modes

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/ghalydongdong/best-racing-game-turbo-apex/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/ghalydongdong/best-racing-game-turbo-apex/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

An original top-down racing game for the make.fun **"Make the best racing game"** bounty.
Out-drive 7 AI rivals over 3 laps on 3 hand-built circuits, in 1 of 12 liveried cars,
across 3 modes — Quick Race, Championship, and Time Trial.

The game is plain static files — no build step, no libraries, no network requests.
It plays offline in a desktop browser from its own files, and every sound is
synthesised live with WebAudio.

## What's inside

- **3 tracks** — Sunset Oval (speedway), Harbor Circuit (street), Mountain Pass (climb)
- **12 cars** — pick your livery, from the Ember Falcon to the Teal Manta
- **3 modes** — Quick Race (3 laps vs 7 AI), Championship (3 tracks, points), Time Trial (solo best lap)
- **Real race rules** — grid start, 3-2-1 countdown, lap timing, best/last lap, live positions,
  off-track slowdown, car-to-car contact, and a full results table with standings
- **Readable HUD** — position, lap counter, lap time, best/last lap, speed in km/h, minimap,
  and a race progress bar

## Play it

```sh
node serve.ts            # serves game/ on http://localhost:8080
# or simply open game/index.html in a desktop browser
```

## How to play

| Input | Action |
| --- | --- |
| **↑ / W** | Accelerate |
| **↓ / S** | Brake / reverse |
| **← →** / **A D** | Steer |
| **Enter** | Start race · race again |
| **← →** on title | Change track |
| **↑ ↓** on title | Change mode |
| **C** on title | Change car |
| **P** | Pause |
| **M** | Mute |
| **R** | Restart race |
| **T** | Back to title (from results) |
