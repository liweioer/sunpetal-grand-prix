# sunpetal-grand-prix

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/liweioer/sunpetal-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/liweioer/sunpetal-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Sunpetal Grand Prix** — an original 8-kart, 3-lap kart racer on the Sunpetal Circuit, played offline in a desktop browser. Start 6th on the grid, drift corners to charge a boost, grab item boxes (Turbo Pepper, homing Comet Shell, Slip Peel, invincible Sun Star), collect sun coins to raise your top speed, hit boost pads on corner exits, and find the dirt shortcut under the top hairpin. Grass drags hard; the shortcut is shorter but narrower and slower. Seven AI rivals race the line, drift, spend items and rubber-band gently, so comebacks come from items and clean lines. Synthesised engine sound, countdown launch boost, lap/position HUD, minimap, live standings and a full results table.

Controls: ↑/W accelerate, ↓/S brake & reverse, ←→/AD steer, Shift/Space drift (release for boost), E/Enter/click use item, P pause, R restart, M mute.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 (or open game/index.html directly in a desktop browser)
```

Source layout: `game/src/track.js` (circuit spline, surfaces, shortcut), `karts.js` (arcade physics, drift, AI), `items.js` (pickups and item effects), `render.js` (pre-rendered track, karts, HUD), `audio.js` (WebAudio synth), `main.js` (race flow).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
