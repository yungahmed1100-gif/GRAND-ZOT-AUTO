# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

"جراند زوط أوتو": an unofficial GTA-style browser comedy set in the real Birkat Al Mouz, Oman. Haidozo (حيدوزو), a University of Nizwa student, survives a semester in his grey 2001 Echo lookalike (الإيكو). Three.js + TypeScript + Vite, no UI framework, no backend.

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
npm run playthrough -- job:water job:key    # the deliveries and Mazen's races (also job:karak, campus, old, jebel)
npm run playthrough -- tales                 # every part of every personal story with both choices (or a part: tale:tannah-1:0)
npm run monkey -- --sessions=6 --minutes=10  # random keys: crashes, frozen screens, stuck places, lost saves (--seed, --fault=wall proves it notices)
node tools/cast.mjs                          # photograph the friends and parents side by side into shots/cast.jpg
node tools/scenes.mjs dinner endHide          # photograph story talks, the motorcycle, the hostel and captions (no name: all)
npm run phone                                # the game at phone size with real touch events, and what the light graphics cost
npm run map                                  # regenerate public/map.json from data/
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/assets/build-cars.py   # rebuild a model file (also build-people, build-props)
node tools/assets/pack-models.mjs cars       # after any of them: compress that model file (no name: all, which also rewrites the smaller people)
```

`smoke` and `playthrough` need an installed Google Chrome. FPS readings drop when something else (e.g. a Blender render) is using the GPU, so check that before optimising.

## Product decisions (from the owner)

- Comedy first, even as visuals become realistic. "Light GTA": fist fights and borrowed cars are allowed; no guns, blood or killing. Police chase and fine, nothing more.
- Run the `humanizer` skill on every script (dialogue, missions, phone and feed text).
- All player-facing text is Omani Arabic, RTL, with Arabic-Indic digits (`arabicNumber`).
- Haidozo wears a dishdasha and goes bareheaded (the owner's choice: no kumma on him, nor on عبود). The homies are طناح (serious, trains, wants a career)، عبود الدب (big, gamer, feeds everybody)، عريس الجنة (gangster who secretly repairs what he takes)، جدو (عبدالصمد, 35, a new old job in every story)، ابو فرح (asleep and wise). How each one talks is in `docs/characters.md`; read it before writing a line.
- The Echo starts slow and is upgraded with earned money. It is a lookalike: no real car branding.
- Flirting (`rizz.ts`) is light comedy between adults; a refusal must be respected.
- The house is سكنات النازحون, and places should match their real locations and street views.

## Architecture

**Coordinates.** Metres, origin at the house (22.9126 N, 57.6758 E), +x east, +z south. Heading 0 faces +z. Real positions convert directly to world positions.

**Map pipeline.** `tools/build-map.mjs` turns `data/raw` (OpenStreetMap + elevation tiles) and `data/traced.mjs` (features traced from satellite views) into `public/map.json`. It levels ground under roads, lays out walled house plots, shop rows and kerbs along the streets with a seeded generator (OpenStreetMap has only about 150 real outlines here), adds palms, and reserves plots for hand-modelled places. The look of each district comes from the Street View survey in `docs/reference.md`; Google imagery is for looking only, never for textures or tracing. Never edit `map.json`; moving a hand-built landmark means updating both its reserved plot there and its code in `src/world/`.

**World.** `createWorld` assembles terrain, roads, buildings, landmarks, home and palms, and returns the shared services everything else uses: `HeightField` (matches the rendered triangles exactly), `CollisionWorld` (static solids; movers are circles) and `RoadGraph` (GPS, traffic and police). Mission destinations are `PLACE_HINTS` snapped to the road graph.

**Town.** `src/world/town/` turns each `Plot` into a house or shop row. A plot has its own frame with +z facing the street, and everything about it follows from its seed `s`, so houses stay the same between runs. `villas`, `compounds` (walls and gates), `yards` (paving, parked cars, trees) and `shops` add boxes to one builder per 280 m square; small repeated parts go through `swarm()`. Walls must stay 3 m clear of other roads (`tests/plots.test.ts`), or the car snags on corners and `drift-night` becomes unfair.

**Old houses and walls.** Plots of type `old` (`oldHouses.ts`) stand right on the street without a yard. `BoxBuilder.box` lets dirt rise from `ground`, `compounds` adds blank arches (`Relief`) and roofed gatehouses to some walls. `rails.ts` puts guard rails along the mountain road; no roadblock is set between them.

**Plants.** `src/world/plants/` grows everything green: `species.ts` is the list, `planting.ts` decides where (all its steps share one row of random numbers, so changing their order moves every tree), `forest.ts` draws near ones as models and the rest as flat pictures taken once at the start (`impostor.ts`), and `litter.ts` strews stones and dry leaves only around the player. A new kind is one entry in `species.ts`. Use `keptOpen` for anything new beside a road: one lamp post in the university gateway made a race unwinnable.

**Landmarks.** `src/world/landmarks/` has one file per real place plus `lamps`, `powerLines` and `clutter` for what stands along the streets. `keptOpen` keeps street objects away from gates and forecourts, and `poleSpot` moves poles out of yard gateways (`inGateway`).

**Still world.** `createWorld` freezes everything it adds: `Pipeline` works out positions once per frame through `refreshPositions` and skips frozen or hidden things. Anything that moves must be added to the scene outside those groups. `RenderScale` lowers resolution when frames run late, by at most 15% on high.

**Assets.** `loadAssets` (`src/core/assets.ts`) loads textures and GLB models before the world is built. A model that fails to load falls back to `simpleFigure.ts` or `simpleCar.ts`. The GLBs are generated by the Blender scripts in `tools/assets/` from `assets-src/` (git-ignored, refilled by the `fetch-*` scripts), so change the script, not the GLB. Only free licences, listed in `ASSETS.md`; the owner lifted the 60 MB limit for laptops (the build is about 62 MB), but phones must stay light: check with `npm run phone`.

**Quality.** `FEATURES` (`src/core/settings.ts`) says what each choice costs: resolution, shadows, draw distance, people textures. `suggestQuality` picks one from the device (iPhones and tablets medium, other phones low, laptops high) until the player chooses (`picked`). `featuresOf` gives phones their own version of each choice (`ON_PHONE`), because their pixels are finer. A device too slow even for 30 FPS (`RenderScale.struggling`) drops to low by itself, unless the player chose. `VIEW` (`src/world/reach.ts`) carries draw distance and small shadows to the world. The people files are chosen at loading, so that part of a change needs a restart. `Pipeline` draws the scene smaller and `Upscaler` (`src/game/upscale.ts`) enlarges it; the low choice skips contact shading, glow and sharpening. `RenderScale` may settle for an even 30 FPS on medium and low.

**Look.** `Pipeline` does ambient occlusion, bloom, tone mapping and grading. `SkySystem` picks light and haze by sun height from its `MOODS` table. Walls and ground use world-projected scans from `surface()`, and `facadeMaterial` draws recessed windows per pixel.

**Light through and between things.** `src/world/softShadow.ts` replaces three.js's shadow taps: sharp at the feet, soft from tall things. `relief.ts` sinks paving, gravel, plaster and rock by the height kept in the blue channel of the `-r` textures. Open terrain is left flat: it fills the screen, and even an unused relief loop in its shader costs 5 ms. To measure a shader, take it out of the code and alternate both versions, since switches hide that cost and the machine drifts. `through.ts` lets light through skin, thin cloth and palm leaves. `Shafts` (`src/game/shafts.ts`) draws sun beams at quarter size, `cones.ts` the light in the air under lamps, `blur.ts` the streaks at speed and `grading.ts` the tint of every hour; the last two are pure and tested in `tests/light.test.ts`. `FEATURES` has one field for each, and all of them may cost 5 ms together on a laptop.

**Wet streets.** `src/world/wet.ts` holds everything about water: `patch()` darkens walls and paving (`soak`), roads get puddles, rain rings and reflections (`water`). `Pipeline.remember` keeps the last frame with its distances, and the road shader searches it; only on high (`FEATURES.echo`) and only when wet, because it costs 2 to 3 ms. Rooms lie east of `DRY_EAST` and never get wet.

**Mirrors.** `PlanarMirror` (`src/world/mirror.ts`) draws the scene a second time, so `Mirrors` (`src/game/mirrors.ts`) allows it only for the hostel mirror and the nearest falaj water, only when in view, and the water only every other frame. `tooFar` leaves out distant things, because a mirror's tilted near plane spoils the far one.

**Motes.** `Effects` (`src/game/effects.ts`) draws dust, smoke, spray, sparks, steam and leaves as one instanced mesh; a new kind is one entry in its table. `Drifting` decides where the wind, his shoes and the karak pots make them.

**One wind.** `src/world/wind.ts` is the only wind: `stepWind` moves it once per frame, `windAt` reads it on the computer and `WIND_GLSL` in shaders. Palms, trees, wires, flags and washing (`cloth.ts`), rain, smoke, birds, puddles, robes, Haidozo's hair (`src/entities/hair.ts`) and the sound of wind all read it, and `WAKE` adds the air dragged along by the fastest vehicle nearby. Never give anything a sway of its own.

**Clouds.** `src/world/clouds.ts` has one cover map that the shader marches through and `sunBehind` reads to dim the sun, so both agree. `FEATURES.clouds` is the number of steps; 0 draws the flat clouds. `Aircraft` works out its flights from the time alone.

**Moving bodies.** `gait.ts` is motion matching over the few captured clips (standing, walking, running): `choose` finds the frame whose feet go on from the present step, one clip plays at a time, and `PoseKeeper` melts the old pose into the new one. Everything laid over a clip belongs in `Character.overlay`, between `settle` and `keep`, or it adds up frame by frame. `limbs.ts` puts feet on `world.footing` (terrain, pavements, ramps) and leans the body, only within `VIEW.feet`. `muscle` says how hard a falling person shields himself.

**Contact.** People on foot slide along walls and `speed` is what was really covered, never what was asked for. `src/game/crowd.ts` keeps bodies apart and decides about bumps. `Footwork` pins a shoe to the ground until its step begins and reports every step (`onStep`), which gives the sound, the footprint and the dust. Cars keep their own collision code, because missions are tuned to it.

**Suspension.** `suspension.ts` is seen and not felt: springs, anti-roll bars and weight transfer move the body and wheels, while `stepCar` alone decides where a car goes. `Car.push` is the measured acceleration, which `cameraRig.ts` uses too. The rig is off for people who ask their device for less motion.

**Small motion.** `PEOPLE_TIME` drives blinking and loose robes in the vertex shader of `character.ts`; the eye positions in `EYES` belong to the scans. `Birds` are moved entirely by the graphics card. Heat shimmer is part of the finishing pass in `Pipeline` and reads the depth buffer. `SkyDome.setLight` makes the light in the shade paler than the visible sky, or shaded ground turns blue.

**Game loop.** `Game.frame` runs physics in fixed steps (`simulate`), then slow systems (`live`), then HUD and render (`present`). An open dialog or menu pauses the first two. `film` moves the camera, `surround` the sky and weather, and `present` fills the HUD (`meter`) and the map (`blips`, `drawMap`). The hidden coffee pots are in `coffeePots.ts`.

**Driving.** `Driving` (`src/game/driving.ts`) owns whatever Haidozo drives: `game.car` is always the Echo, `game.ride` is the car in use, which may be borrowed from `world.parked` or from `Traffic`. `roadSpec` lowers grip on sand (`world.tarmac`) and power with damage; borrowing a parked car opens its yard gate, and `canReachRoad` moves a walled-in one to the road; a wreck must still be able to finish every mission. `Knockables` moves the small objects listed in `world.loose`, `Skids` draws tyre marks, and `People` make bystanders jump clear of moving cars, so nobody is ever hit. Missions with passengers accept only the Echo.

**Vehicles.** `src/entities/vehicleKinds.ts` gives each kind (cars, two muscle cars, two motorcycles, two lorries) its size, mass, turning circle, camera and engine voice; every system reads it from there, and `LAYOUT` in `carModel.ts` must match the Blender scripts in `tools/assets/cars/` (`kit.py` has lamps, wheels and seats, `town.py` the everyday cars, `specials.py` the rest). Every part also has a `-lite` twin for the distance. Parked cars (`town/parkedCars.ts`) are two batched meshes: only the ten nearest are detailed, and their shadows are always the light model. `crash.ts` shares speed by mass. `src/world/specials.ts` parks the rare ones and عريس الجنة's motorcycle with its `lightStrips` (glowing paint, no light), `state.garage` holds the one won from مازن, and `src/game/haul.ts` has the two delivery jobs.

**Physics.** `src/physics/` is a small Rapier world that exists only around what is moving, loaded after the first screen; without it `Knockables` and falls use simple movement. Things in `world.loose` are instanced until touched, then become bodies (at most 36 at once). `firm` things such as lamp posts fall only above that speed. Cars still drive on `stepCar`, which every mission is tuned to, and only push physics bodies. `Tumbles` handles rag dolls: only the loser of a fight, or Haidozo himself, may fall.

**Things.** `src/world/things/` puts small scenes of objects (`shapes.ts`) in front of shops, in yards, under palms and at the car meet-up. `heap()` draws all of them with one `BatchedMesh`; a new kind needs only an entry in `THINGS`. `Hands` (`src/game/hands.ts`) lets Haidozo lift, throw (G) and sit (C); sitting makes time run faster, and thrown food attracts goats. Loose things without a `name` cannot be lifted.

**Instructions.** `nextStep` (`src/game/nextStep.ts`) turns a mission step and the present moment into one exact instruction, and names what is wrong (too fast, wrong car, still in a room). `Guidance` (`src/game/guidance.ts`) decides where to go now, detours included: `aims()` leads to the car, the door or the person before the goal, while `Game.targets()` keeps the goal itself. The panel, the floating marker, the map line and `Beacons` all follow `aims()`, and the circle on the ground is as large as the area that counts. A new kind of step needs an entry in `nextStep`; `tests/nextStep.test.ts` checks every step of every mission.

**Arrests.** `Pleading` (`src/game/pleading.ts`) plays the scene where Haidozo says آسف سيدي until the fine shrinks. The rest of the game is paused while `pleading.active`. Bumps from police cars never damage a careful mission's cargo.

**Police.** `Pursuit` (`src/entities/pursuit.ts`) holds the rules of a chase without any cars: five stars, who has seen him and in what, the search area and the fine. `Police` drives the cars: one is always on patrol, more come with each star, and four stars bring roadblocks. Officers need a clear line of sight, and another car, going on foot or new paint makes him hard to recognise. Being chased must never add stars by itself, or `drift-night` cannot be won: check with `npm run playthrough -- drift-night --repeat=9`.

**Uniform.** `uniform.ts` repaints the scanned shirt and trousers in the shader (`DUTY`) and hangs belt, badge, name strip and shoulder boards on the bones. The badge is invented and only «شرطة» is written anywhere: no real crest or name. `FLEET` in `police.ts` says what comes with each star; stars three and five bring motorcycles.

**The junction.** `JunctionDuty` (`src/game/junction.ts`) puts a policeman at the busiest crossing in the rush hours. `busyJunction` lets two roads take turns, `Traffic` obeys, and Haidozo only gets a comment.

**Officers on foot.** `Officer` (`src/entities/officer.ts`) gets out of a standing patrol car, runs to the driver's window and walks back afterwards; at most two are out. `Pursuit.update` measures the nearest hand, not the nearest car, so nobody is arrested before an officer reaches him, except after nine seconds behind something solid. He runs slower than Haidozo and is pushed clear of cars.

**Speed cameras.** `radarSpots` (`src/world/landmarks/radars.ts`) spaces them along the main road and `SpeedCameras` (`src/game/speedCameras.ts`) flashes above 90 km/h. They cost three rials at most, nothing during missions and jobs or in a borrowed car, and never call the police. A camera that has been knocked over stops working.

**Following a car.** `Chauffeur` (`src/game/chauffeur.ts`) drives a car along a line of road points; `Race` and `Tail` both use it. `Tail` (`src/game/tail.ts`) judges the distance with the pure `follow`: too close for some seconds and the driver notices, too far and he is lost. He dawdles when Haidozo falls behind, and the line on the map shows the way he took. At the end `Game.stakeout` films whoever got out while Haidozo stays in the car.

**Traffic by the hour.** `trafficShare(day, hour)` (`src/entities/rhythm.ts`) says how many of the cars are out: peaks in the morning, at midday and in the evening, quiet at prayer times, on Friday morning and at night. A day is a Friday when `day % 7 === 6`. Cars join and leave only out of sight, and fewer drive during a race. **Traffic.** `pace` (`src/entities/following.ts`) is the Intelligent Driver Model: every driver keeps a gap to whoever is ahead and brakes early. **Traffic jams.** Drivers whose ways cross wait for each other. `Traffic.inRing` finds rings of drivers who all wait for the next, and lets one go; without it a junction stays blocked for ever (`tests/traffic.test.ts`, more seeds with `SEEDS=1,2,3`).

**Personal stories.** `src/game/tales/` holds nine stories as data: parts (`Chapter` is a `Mission`), choices and endings. `Stories` (`src/game/stories.ts`) plays them through `MissionRunner`, brings the people a step needs (`meet`), and never raises `state.mission`. A step with `when` is played only after that choice. Every ready story can begin face to face (`ready`), but only two call by phone (`calling`). Endings follow the choice, kept in `state.tales`.

**Conversations on camera.** While a dialog is open on foot, `Game.conversation` picks who is filmed and `ChaseCamera` shows them over the other one's shoulder; where walls leave no room the normal view stays. At night `home.lend` moves the lamp over the hostel door to the talk, so no light is ever added.

**Rooms.** `src/world/rooms/` has the hostel, the karak shop and the lecture hall, each on its own flat floor at x = 3000 and beyond. `Indoors` (`src/game/indoors.ts`) opens the doors, hides the town and seats people by the hour. Cars, police and street surprises wait while `indoors.room` is set.

**Townswomen.** `townswomen.ts` has the doctor, bookseller, teacher and engineer: jobs, not flirting. A motorcycle fall sets `player.sore`, so he cannot run fast until the doctor, sleep or time cures it.

**Women and outings.** `crushes.ts` holds each woman's look, job and own conversation; all are adults with a stated age, job or late study year. A number leads to a message in the phone and one friendly outing (`outing.ts`). Three bad answers or a refusal end it for the day.

**Street surprises.** `streetScenes.ts` holds the small scenes that pop up while he roams, and `Surprises` (`src/game/surprises.ts`) runs one at a time: talk with choices, catch somebody on foot, or push a car. A scene with `after` is the second meeting with the same person. They never start during a mission, job or police chase, and keep 70 m away from places of worship. `game.surprises.start('sandals')` in the console begins one at once.

**Fights.** `Fight` (`src/game/fight.ts`) is a pure state machine; `Brawl` connects it to people, input and sound, and `poseFighter` bends the arms on top of the captured motion. Only the grown men in `ROWDIES` and willing homies can be fought, and nobody gets hurt: the loser gives up with a joke.

**Races and jobs.** `Race` (`src/game/race.ts`) drives the rival, who waits for a slow player and hurries after a fast one; both are measured with `toGo`. `Jobs` (`src/game/jobs.ts`) holds everything outside the story: taxi, races with مازن, penalties (`Shootout`), the photo contest and jumps. Only one runs at a time (`jobs.busy`), and starting a mission drops it. `Car.ramp` tells a car how high the planks under it are; `src/world/ramps.ts` has the ramps, which need a clear run-up and landing. Hostel items are in `src/world/hostel.ts`, hidden until bought.

**Phone.** `PhoneView` (`src/ui/phone.ts`) only draws the screen; `Phone` (`src/game/phone.ts`) makes calls, the camera and the feed act on the game. The words live in `contacts.ts` and `social.ts`. `phone.film(moment)` posts a clip, and its picture is read from the canvas right after a frame is drawn. The inbox is worked out from the save, never stored. An open phone pauses the game.

**Weather.** `forecast(day, hour)` (`src/game/weather.ts`) decides the weather from the date alone, so nothing is saved; `stepAir` lets the air follow slowly, and the wadi comes last. It never rains during a mission (`holdRain`), or `karak-run` becomes a matter of luck. `SkySystem` tints sky and haze, `WETNESS` and `PUDDLES` wet the ground and roads, and `Weathering` draws rain and the wadi. Try one with `game.skyOverride = 'rain'` in the console.

**Town life.** `routines.ts` says where each kind of person is at each hour and what they do there (`HABITS`: talk in pairs, phone, sweep, photo, sit on a chair from `world.seats`). `smalltalk.ts` has what each role says: use `chatOf` and `calledOf`, because some lines and all names differ for men and women (`by`). Keep people, jokes and flirting well away from places of worship (`tests/routines.test.ts`). `People.follow` moves them only while nobody can see. `Goats` ignore everything except a car in their way, and `Kickabout` runs the evening football.

**Sound.** Everything is synthesised with Web Audio. `radioScore.ts` holds the three stations as data and `Radio` plays them ahead of time; `Ambience` mixes wind, rain, insects, birds, voices and steps from what `Soundscape` reads around the player. There is no call to prayer: a synthetic one would not be respectful.

**Start and settings.** `main.ts` goes through the stages of `LoadingScreen` (`src/ui/loading.ts`) and shows `troubleScreen` when something fails. `Settings` (`src/core/settings.ts`) are stored apart from the save, checked on reading, and applied by `Game.configure`; the panel uses buttons only, so a controller can work it. `Coach` (`src/game/coach.ts`) shows each entry of `HINTS` once, when it first becomes useful. A touch device skips the title screen and continues the save (`main.ts`); «لعبة جديدة» is also in the pause menu's settings. `guardStart` (`src/core/startGuard.ts`) notices when the last start took the browser down and then picks the light picture. **Reading time.** `readingTime` (`src/core/reading.ts`) decides how long hints and toasts stay. `Glance` shows the task panel for three seconds when a goal first appears, on every device, and again when he closes the pause menu (the owner found a lasting panel spammy); the marker, the map line and the prompt keep guiding.

**Touch.** `touchKeys` (`src/core/touch.ts`) decides which buttons make sense now, and `TouchPad` (`src/ui/touchPad.ts`) presses the same key codes as a keyboard, so no game system knows about touch. `input.usingTouch` starts from the device and follows whatever was used last. `TOUCH_NAMES` must say what the button says, between « and », or the HUD will not draw it as a key. The phone layout is in `src/touch.css` under `.by-touch`; a phone held upright pauses the game. `fullScreenButton` (`src/ui/fullScreen.ts`) fills the screen where the browser allows it; iPhone Safari allows it to no page, so there it explains how to add the game to the home screen (`public/manifest.webmanifest`, the Apple tags in `index.html`).

**Controller.** `Input.poll` turns a gamepad into the same key codes the keyboard uses. While buttons are on screen it moves through them instead. Hints on screen must use `input.name('E')`.

**State.** `GameState` is immutable and changes through `Game.update`, which is also where achievements are awarded; bypassing it skips them. It is saved to localStorage, so new fields need a default in `newGame()`; `mend` replaces broken values from it one by one, and lists of anything but strings need a sample in `SHAPES`.

**The lie.** Haidozo told his mother that he is first in his class. The main story remembers his decisions in `state.plot` (`oil`: `father` or `car`; `dinner`: `table` or `hide`), steps with `when` follow them, and `graduationOf` picks one of three endings. `settlePlot` fills in decisions that an old save has already passed. The gesture `scratch` (he scratches his head) comes before every lie and never with the truth; `tests/story.test.ts` checks this.

**Parents.** `GUESTS` in `cast.ts` are people who are not in town until a step brings them (`meet`). A `goto` with `outside` makes everybody leave the car for the talk that follows (`Stories.alight`), because inside the car no faces can be seen. After a `film` step with `meet`, and after penalties, the people step in front of him (`Stories.surround`). ولد الجيران is only a voice in a headset and has no body.

**Unasked words.** `Chatter` (`src/game/chatter.ts`) connects two pure modules to the game. `reactions.ts` picks what friends and strangers say from what just happened (`Facts`); lines with `when` come first, and nobody repeats himself before he runs out. `carTalk.ts` lets passengers talk while driving: `EXCHANGES` belong to missions or to a pair with an old argument, `JOLTS` answer a crash, speed, a drift or an escape. It is silent in chases, talks and the last 20 seconds of a limit. `HudFrame.caption` shows it under the task panel.

**Missions** are data in `src/game/missions/` (one file per act), executed by `MissionRunner`, which knows nothing about rendering or UI. `say` and `quiz` steps wait for the UI to call `advance()`. The order of `MISSIONS` is the story order and the save stores an index into it, so inserting missions needs a new `STORY` number and a list of the old order for `resumeAt`. `fight`, `film`, `race`, `throw`, `topple`, `tail` and `penalties` steps finish through `Game.happened`. An `earn` step with `work` counts only what he is paid from then on, not what he already has. After changing missions, the map, car or police, run `npm run playthrough`.

## Performance rules that are easy to break

- `npm run smoke` fails when a view needs more than 900 draw calls or 3.2 million triangles. Traffic is random, so measure `shops` and `town` several times before trusting a pass. In `town/index.ts` larger squares mean fewer calls but more triangles.
- A mesh with several materials costs one call per geometry group: merge the groups, as `signBoard` does.
- Never toggle a light's `visible` or add lights at runtime: a changed light count recompiles every shader. Set the intensity to 0 instead. Street lamps light the ground with additive discs.
- Static props go through `bake()` (one mesh per material); repeated ones use `InstancedMesh`.
- `src/world/surfaces.ts` and `atmosphere.ts` change three.js shaders by string replacement; check them after a three.js upgrade.
- People and vehicles share materials and geometry. Clone a material only when its colour really differs.
