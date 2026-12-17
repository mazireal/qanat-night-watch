# Qanat Night Watch — 12 nights, 24 relics, 18 feats, 3 difficulties, lure+smoke+flask gadgets, ghost unseen

[![make.fun bounty](https://make.fun/badge/best-stealth-game-20261216-1200.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200)
[![rank](https://make.fun/badge/best-stealth-game-20261216-1200/mazireal/qanat-night-watch/rank.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200)
[![reward](https://make.fun/badge/best-stealth-game-20261216-1200/mazireal/qanat-night-watch/reward.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200)

A top-down stealth game set in the qanat water vaults of Yazd. You are the
qanat-keeper's apprentice: over **12 nights** you slip past **6 guard types**
(warden, lantern-bearer, captain, sentry, runner, hound & handler), steal the
brass seals, turn the sluice wheels, and get out before dawn — ideally as a
ghost who was never seen.

## Systems

- **3 gadgets (Q/F/G)** — wind-up noise lure pulls patrols for 6s then chirps,
  smoke bomb blinds vision cones and cameras for 6s, water flask douses
  lanterns from range; 2 of each per night, unspent gadgets score.
- **3 difficulties (T)** — Quiet / Watchful / Dawn Patrol change detection
  speed, patrol speed, chances and score multiplier (x0.85 / x1.0 / x1.4).
- **24 relics + 18 feats** — two optional relics hide in every night (+400
  each); named feats (Ghost, Greedy Ghost, Bird Whisperer, Smoke Escape...)
  are earned on the win report and accumulate on the campaign map.

- **Vision cones with readable AI** — patrol → suspicious → chase → search,
  intent shown in words above every guard, detection meter that gives you a
  chance to recover by breaking line of sight.
- **Noise & footprints** — sprinting is loud, crouching is silent, canal water
  splashes, and hounds follow the dust prints you leave standing up.
- **Stone distractions** — aim with the mouse, click to throw; guards leave
  their patrol to investigate the clink.
- **Light & cover** — douse lanterns with E to make shadow, hide crouched in
  reed beds or behind crates, wear the warden disguise (but not up close).
- **Cameras & trip-beams** — sweeping camera cones and blinking laser beams
  you duck under crouched; either one raises the alarm.
- **Ghost scoring** — itemized score with never-seen and no-alarm bonuses,
  S/A/B/C/D ranks per night, and a draft of 1 of 12 boons after every night.
- **Lockpicking** — iron gates (nights 9-12) open by holding E; picks tick
  audibly and pull nearby guards, Brass Picks boon halves both.
- **Wet tracks** — canal water soaks you for 9s; wet prints show blue,
  last longer and hounds scent them from further, even crouched.
- **Patrol shifts** — the first alarm reverses every patrol route and
  quickens the watch for the rest of the night.
- **Ghost route replay** — the win report draws the exact line you walked.
- **Feel** — synthesized WebAudio (guard footsteps you can locate by ear,
  heartbeat under detection), particles, screen shake, floating callouts.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts   # then open http://localhost:8080
```

Controls: WASD/arrows move · SHIFT sprint (loud) · C/CTRL crouch ·
mouse aims, click throws a stone · E douse lantern / hold to turn sluice ·
P pause · R restart night · ESC campaign map · M mute.

## Layout

- `game/` — the playable static game (no network, no build step)
  - `game/src/levels.js` — 12 hand-built vaults, guard rosters, 12 boons
  - `game/src/guards.js` — patrol/suspicious/chase/search brains
  - `game/src/systems.js` — stones, cameras, trip-beams, footprints
  - `game/src/world.js` — tiles, collision, line-of-sight, light
  - `game/src/render.js` / `screens.js` — vault rendering, HUD, campaign, reports
  - `game/src/audio.js` / `fx.js` — synthesized sound, particles, shake, callouts
  - `game/src/shots.js` — deterministic staged screenshots (`?shot=cover` etc.)
- `screenshots/` — 4 staged renders of the game's own code
- `main.ts` — hands `game/` + `screenshots/` + dossier to the grader

Built for the [make.fun best stealth game bounty](https://make.fun/bounty/best-stealth-game-20261216-1200).
Every level is verified reachable (seals, sluice, disguise and exit) by a
breadth-first search over its tile map before it ships.

MIT licensed — see `LICENSE`.
