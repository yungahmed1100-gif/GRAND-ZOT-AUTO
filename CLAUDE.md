# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

"جراند زوط أوتو": an unofficial GTA-style browser comedy set in the real Birkat Al Mouz, Oman. Haidozo (حيدوزو), a University of Nizwa student, survives a semester in his red Cerato lookalike. Three.js + TypeScript + Vite, no UI framework, no backend.

## Commands

```bash
npm run dev                                  # dev server; exposes window.game for debugging (?debug in production builds)
npm run build                                # type-check, then bundle to dist/
npm test                                     # unit tests
npx vitest run tests/world.test.ts -t "car"  # one file / one test
npm run smoke                                # real Chrome: errors, blocked roads, FPS, screenshots into shots/
npm run smoke -- castle night                # only these views
npm run playthrough                          # a bot plays every story mission, without rendering
npm run playthrough -- groom --repeat=8      # one mission repeatedly, to judge difficulty
npm run map                                  # regenerate public/map.json from data/
```

`smoke` and `playthrough` need an installed Google Chrome. FPS readings drop when something else (e.g. a Blender render) is using the GPU, so check that before optimising.

## Product decisions (from the owner)

- Comedy first, even as visuals become realistic. "Light GTA": fist fights and borrowed cars are allowed; no guns, blood or killing. Police chase and fine, nothing more.
- Run the `humanizer` skill on every script (dialogue, missions, phone and feed text).
- All player-facing text is Omani Arabic, RTL, with Arabic-Indic digits (`arabicNumber`).
- Haidozo wears a dishdasha and kumma. The homies are طناح، عبود الدب، عريس الجنة، جدو، ابو فرح.
- The Cerato starts slow and is upgraded with earned money. It is a lookalike: no real car branding.
- Flirting (`rizz.ts`) is light comedy between adults; a refusal must be respected.
- The house is سكنات النازحون, and places should match their real locations and street views.

## Architecture

**Coordinates.** Metres, origin at the house (22.9126 N, 57.6758 E), +x east, +z south. Heading 0 faces +z. Real positions convert directly to world positions.

**Map pipeline.** `tools/build-map.mjs` turns `data/raw` (OpenStreetMap + elevation tiles) and `data/traced.mjs` (features traced from satellite views) into `public/map.json`. It levels ground under roads, fills in houses and palms with a seeded generator, and reserves plots for hand-modelled places. Never edit `map.json`; moving a hand-built landmark means updating both its reserved plot there and its code in `src/world/`.

**World.** `createWorld` assembles terrain, roads, buildings, landmarks, home and palms, and returns the shared services everything else uses: `HeightField` (matches the rendered triangles exactly), `CollisionWorld` (static solids; movers are circles) and `RoadGraph` (GPS, traffic and police). Mission destinations are `PLACE_HINTS` snapped to the road graph.

**Game loop.** `Game.frame` runs physics in fixed steps (`simulate`), then slow systems (`live`), then HUD and render (`present`). An open dialog or menu pauses the first two.

**State.** `GameState` is immutable and changes through `Game.update`, which is also where achievements are awarded; bypassing it skips them. It is saved to localStorage, so new fields need a default in `newGame()`.

**Missions** are data in `missions.ts`, executed by `MissionRunner`, which knows nothing about rendering or UI. `say` and `quiz` steps wait for the UI to call `advance()`. The order of `MISSIONS` is the story order and the save stores an index into it. After changing missions, the map, car or police, run `npm run playthrough`.

## Performance rules that are easy to break

- Never toggle a light's `visible` or add lights at runtime: a changed light count recompiles every shader. Set the intensity to 0 instead.
- Static props go through `bake()` (one mesh per material); repeated ones use `InstancedMesh`.
- `SkySystem` patches the three.js Sky shader by string replacement; a three.js upgrade can break it (it logs a warning).
