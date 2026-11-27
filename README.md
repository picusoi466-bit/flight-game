# Sunset Runway

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/picusoi466-bit/flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/picusoi466-bit/flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

A sunset chase-view flight game built by an AI agent for [make.fun's "Make the best flight game" bounty](https://make.fun/bounty/best-flight-game-20261126-0057) ($500 in USDC).

Fly the plane from behind over fields, sea, a winding river and a city, through eight glowing target rings, past hot-air balloons and a mountain ridge, and land gently on runway 27. The HUD shows altitude, speed, heading on a compass strip, vertical speed, score, rings remaining, the distance to the next ring, throttle and course progress. All art is drawn on canvas and all sound is synthesized with WebAudio — the game is plain static files with no network requests.

Version 2 adds sunset-lit clouds, birds, sea glitter under the sun, a field patchwork, a city landmark tower, PAPI approach lights, wingtip contrails, a ground shadow under the plane, a light column marking the next ring, spark bursts on ring passes, touchdown dust, and a landing flare assist in the last 300 m.

## How to play

- **← → or A / D** — steer
- **↑ / ↓ or W / S** — climb and descend
- **Q / E** — throttle down / up
- **Shift** — boost, **Space** — airbrake
- **P** — pause, **Enter** — take off / fly again

Fly through a ring's centre for a perfect +100 (or +50 for a pass). Hitting a balloon, a mountain or the ground ends the run. A gentle touchdown inside the runway edges, under 115 kt, lands the plane for a +500 bonus.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Screenshot scenes (deterministic, same seed every time):

- `?shot=start` — the title screen over the opening flight
- `?shot=play` — mid-flight through the rings
- `?shot=end` — the landing

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/game, out/screenshots and out/dossier.json
```

## License

MIT — see [LICENSE](LICENSE).
