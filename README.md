# Ember Isle

[![make.fun bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/joshwilsonwill-boop/ember-isle/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/joshwilsonwill-boop/ember-isle/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A 2D top-down survival game on a small island clearing. Gather wood,
stone and berries, build a campfire, a shelter and walls, and survive
the night while wolves circle your firelight. Hunger drains over time,
health drains when you starve or when a wolf bites, and the shelter
heals you. Days pass on a sun and moon dial; night is when the island
gets dangerous.

## Screenshots

![Ember Isle at dusk, campfire lit](screenshots/1-cover.jpg)
![Night on the isle, wolves circling the fire](screenshots/2-night.jpg)
![Gathering wood at midday](screenshots/3-gather.jpg)
![Title screen](screenshots/4-title.jpg)

## How to play

- Move with WASD or the arrow keys, or click a spot to walk there.
- Walk up to a tree, rock or berry bush and press E (or click it) to
  gather wood, stone or berries.
- Press Q to eat a berry and restore hunger. Eat before hunger hits
  zero, or your health starts to drain.
- Build with gathered resources: 1 builds a campfire, 2 builds a
  shelter, 3 builds a wall. Campfire light holds wolves back, the
  shelter slowly heals you, and walls block wolves.
- Wolves spawn after dusk and circle outside the firelight. Survive
  until dawn to see the next day.
- P pauses, Enter starts or restarts, M toggles sound.

## How to run

Serve the `game/` folder with any static HTTP server and open
`index.html` in desktop Chrome. For example:

```
cd game
python3 -m http.server 8080
```

Then open http://localhost:8080. The game makes zero network requests:
every script, style, image and sound is a file under `game/` or drawn
procedurally in code. All art is original, drawn in canvas. No
third-party assets.

## Screenshots

`?shot=title` shows the title screen, `?shot=gather` a midday
gathering scene, `?shot=cover` a dusk camp scene, `?shot=night` a full
night scene with wolves. Each state paints synchronously and sets
`window.__shotReady` to true.

## License

MIT. See LICENSE.
