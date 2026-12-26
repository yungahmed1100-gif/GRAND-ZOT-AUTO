# Overnight progress (24 Dec 2026, deadline 10:00)

Plan: approved, nine stages. Local commits only. No new features after 09:15.

Owner, 03:50: "add objects do anything possible to make this as accurate as possible to birkat almouz".
So accuracy and real street objects come first, right after the frame rate.

| Stage | State |
|---|---|
| 1. Steady 60 FPS | done: 60 FPS measured at 1080p, frame time 20 to 12 ms |
| 2. Landmarks and real objects | done: fort to its real plan, hill tower, university arch, karak shop, station and machines, mosques, falaj, power lines, 11 kinds of street objects |
| 3. Drive anything | done: borrow parked or traffic cars, own handling per kind, sand, tyre marks, dents, dirt, repair at the workshop, 609 loose objects, bystanders jump clear |
| 4. Five stars and fists | done: patrols that must see you, search area on the radar, roadblocks at four stars, hiding, changing car, repainting; fist fights with three troublemakers and sparring with four homies |
| 5. Phone | done: map and GPS, calls that do something, messages with jobs, camera, bank, a feed that films what you do |
| 6. Living town and weather | done: daily routines, evening football, goats, reactions to horns and crashes, clear/cloud/dust/rain, wet roads, the real wadi runs, lamp light on the ground |
| 7. Sound and controller | done: three original radio stations, layered engine and world sounds, controller with menus and hints. Levels were measured, nobody has listened yet |
| 8. More missions and side jobs | done: 4 missions, taxi, races, penalties, photo contest, 5 jumps, hostel items; yard gates open for borrowed cars (605 of 979 parked cars had been trapped, now 35) |
| 9. Looks | done: neutral shade light instead of blue, rock beds and ledges, boulders in the wadi, a worn pitch, birds, heat shimmer around noon, blinking, robes that move in the breeze. Panel gaps and mirrors were already modelled |
| 10. Known gaps | done: 50 yard gates had a lamp or power pole standing in them, natural brown for the old quarter, campus palms and hedges, five-star chases measured (at most 881 calls, 3.12M triangles, 59 to 60 FPS) |

## Choices made without asking

- Bait Al Redidah was rebuilt to its true plan, with the gate facing south. The mission stop beside it did not move.
- Roadside boards carry invented jokes. No real shop names, people, plates or phone numbers from Street View are used.
- Damage weakens the car only slightly, and the homies patch it up before each mission, so a wreck can never block the story.
- Missions with passengers accept only the Echo.
- The workshop moved 2.6 m forward: its back wall stood on the road and trapped cars.
- Rain is promised once, on day 2 at 16:00, and is rare after that. Wet roads take away 16% of the grip, so rain waits until a mission is over.
- The karak crowd thins out around sunset, with no message about it.
- No call to prayer: a synthetic one would not be respectful, and no recording was cleared.
- Grandpa (جدو) never fights. Losing a street fight costs one riyal.

## Known problems

- `drift-night` is won by the bot in about half its attempts (14 of 27; before the police rebuild 14 of 47).
- The shops view needs 3.03M to 3.19M of 3.2M triangles, depending on traffic: new geometry there must be light.
- 10 of 1,128 parked cars stand where no road can be reached. Taking one puts it on the nearest road, with a joke.
- The bot saw one sound error from a value that was not a number. It did not come back in about 100 runs; the sound code now skips such values and the bot reports the last good state if it happens again.

## 24 December 2026, afternoon

- Main car is now a grey 2001 Echo lookalike, called الإيكو. Red cars in old saves turn grey; other colours stay.
- Two muscle cars, two motorcycles, a water tanker and a tipper: parked in town, rare in traffic. One muscle car can be won from مازن.
- Two jobs: karak by motorcycle, water by tanker.
- Real physics (Rapier) for objects, lamp posts, bumpers, bonnets and falls.
- Arrests: Haidozo apologises, cries, salutes or faints to lower the fine.
- Patrols without a reason to chase now give way, because they used to ram the groom.
- About 3,500 loose things in front of shops, in yards, on farms and at a car meet-up beside the pitch, all drawn in one call. Haidozo can lift and throw them (G), sit on chairs while time runs (C), and lure goats with food.
- 24 more people with roles: builders, couriers, gardeners, tourists, shoppers and car lovers. They talk in pairs, sit on chairs, use phones, sweep and take pictures, and each can be spoken to (E). Kind answers pay once a day.
- Six new women with their own conversations, eleven in all. A number brings a message on the phone and one friendly outing to the karak shop, the fort or the falaj.
- Fixed: clothes flashed orange on every blink; closing a talk with E started it again at once; Elena and the tourists stood beside the Quran school and were moved away.
- Final shape: loading screen with progress and tips, title screen with the saved day, settings (sound, radio, camera speed, graphics, hints), hints that appear when they are first useful, and clear messages when something cannot load.
- Two new missions: أولمبياد السكن (throw things, then knock over the meet-up) and سيارة الزفة (bring a clean car to the council on time). Old saves continue at the right place.
- The bot now plays both deliveries and Mazen's four races. That showed both deliveries were nearly impossible, because the brakes alone spilled the load, and that taking the job's own motorcycle brought the police. Both are fixed.
- Policemen get out of the car, run to the window and walk back; Haidozo can outrun them on foot.
- Eight speed cameras on the main road flash above 90 km/h.
- Street surprises: 11 small scenes that pop up while roaming, such as catching a sandal thief on foot, pushing the groom's car, or paying three riyals for a course on getting rich.
- Measured: 60 FPS with 29 objects in the air; a lorry fits along all 117 km of main road.
- Two women's scans were left out (bare arms, a tattoo and an emblem). New women use the abaya and tunic models in other colours.

## 24 December 2026, evening: people and testing

- Nine personal stories in 19 parts, each with a choice and two endings: طناح، عبود، عريس الجنة، جدو، ابو فرح، مازن، الدكتور صارم، ليان، وضحى. They come by phone or face to face, and the pause menu has a tab for them.
- Eight new women: three to flirt with (لبنى، رحمة، بسمة), four with jobs in town (د. بدرية، مريم، خديجة، عبير) and وضحى, a rally driver. Six new women's faces and four men's, and 12 more passers-by.
- Three rooms: the hostel, the karak shop and the lecture hall.
- Conversations are filmed over the shoulder, with a warm light at night.
- `npm run monkey` presses random keys. Four planted faults prove that it notices crashes, broken numbers, blocked movement and frozen dialogs.
- Fixed: one broken value in a save stopped the game from ever opening; every new car added a texture that was never freed; random number plates had Latin digits; a story shown as ready could not be started in person.
- Fixed: with no money, a shop menu had nothing a controller could press, so every menu now has a leave button; five women stood on the asphalt; signs were drawn in six pieces instead of two.
- The busiest street passed its drawing limit only by luck (843 to 962 calls against 900, depending on traffic). House parts now share larger squares: 747 to 841 since. Parked cars disappear at 195 m instead of 210.
- Easier: the water job (from 13 losses per 9 wins to 1 loss per 6 wins), Mazen's first race (12 losses per 6 wins to 1), two story races, and what two stories ask him to earn.
- First tried now, and working: knocking a camera over, driving off from an officer, taking walled-in cars, and lifting, throwing, settings and phone with a (simulated) controller.
- Measured at 1080p on the M2: 58 to 60 FPS; with the processor slowed four times 41 to 60.
- Not tested: Windows, a really weak computer, a phone, Safari, and any sound by ear.

## 24 December 2026, clearer missions

- A panel at the top right shows the mission, the step (١ من ٣), the goal and one exact instruction with its key and the distance.
- The place carries its name and distance on the screen, with an arrow at the edge when it is out of view. The stop is a pink circle as large as the area that counts, with a beam seen from far away.
- Detours come first: to the Echo, out of a room, to the karak man. Arriving too fast or in the wrong car is said instead of silently doing nothing.
- After 25 seconds without getting closer the panel moves to call attention. Between missions it shows how to start the next one.

## 26 December 2026: phones and lighter drawing

- The game runs on phones: thumb stick, pedals and buttons that appear when they are useful. It tells phones, tablets and laptops apart by itself.
- Phones load people files of 7 MB (laptops 22 MB), and the scene is drawn small and enlarged with FSR 1.
- `npm run phone` measured at most 468 draw calls and 1.56M triangles on the light setting. That is a laptop pretending to be a phone: real speed, heat and memory are still untested.
- iPhone Safari, fullscreen and the notch margins are also untested on a real device.

## 26 December 2026: wet streets

- Rain darkens walls, paving, ground and robes. Roads get puddles with rings from the drops, and on high they reflect the street from the last frame.

## 26 December 2026: a longer story with deeper characters

- 22 missions instead of 16. حيدوزو told his mother that he is first in his class, and she told the whole village. The player decides whether his father, the dinner table or the bus stop hears the truth, and there are three graduations.
- New people: his mother and father. New clothes for طناح، عبود، عريس الجنة and ابو فرح, and every old scene was rewritten to fit the owner's descriptions. The voices are in `docs/characters.md`.
- People react to what just happened: 90 lines for the friends, 26 for strangers, and shouts from the pavement after a crash. Passengers talk and argue while he drives.
- Six more people with small problems, each met twice. عريس الجنة's motorcycle stands near the hostel. The hostel has weights, a controller and the ledger under a pillow.
- For important talks everybody gets out of the car, so faces can be seen. A voice on the phone is no longer shown as a random passer-by.
- Old saves continue at the same mission. Decisions they have already passed count as "talked about the car" and "told it at the table".
- The dialect was written without a native reader. The owner should read it.

## 26 December 2026: seven more missions

- 29 missions instead of 22: صابون في العين، المصيبة إنها وافقت، حارس ١٩٩٨، ابو فرح صاحي، من يصب الزيت؟، نقطة ضعف and العب صدق. Everybody turns out to hide something, which leads up to the dinner.
- Two new kinds of task: following a car without being noticed, and penalties inside a mission. Two new people, the guide مزون and الأستاذة عايدة, and a boy who is only heard.
- New lines for friends, passengers, strangers and his mother about each new mission. The father's ending and طناح's job return at the graduation.
- Fixed: `debt` asked him to earn 15 rials but counted what he already had, so it was over at once. Now three rials of real deliveries.
- Fixed: cars whose ways crossed waited for each other for ever, up to ten minutes in a test, and the queue behind them grew. Patrol cars no longer stop for Haidozo when he stands beside their lane.
- Fixed: in `honours` the professor spoke from far away and was not in the picture.
- `npm run smoke` now fails when the car does not move in its drive.
- Old saves continue at the same mission.
- The dialect of the new missions has not been read by a native speaker either.

## 26 December 2026: wind, weight and motion

- One wind moves palms, trees, wires, flags, washing, rain, smoke, puddles, birds, robes and hair, and is heard as well. Passing cars drag air along.
- Clouds have a body, drift with the wind and dim the sun as they pass. Phones keep the flat ones. An airliner crosses every three minutes.
- People change between standing, walking and running without a jump, lean into turns, bend their knees when they land, and put their feet on slopes and pavements. They stood 11 cm deep in every pavement before.
- Whoever falls shields himself with his arms, goes limp and gathers himself before he gets up.
- Cars rock on four springs, dip when they brake and lean out of bends. Driving itself is unchanged. Traffic keeps its distance and brakes early.
- The camera lags, swings and sinks with the car. It keeps still for people who asked their device for less motion.
- Not done: the captured clips are only standing, walking and running, so there are no separate starts, stops or turns on the spot. The town has no stairs to climb.
- The map gained the eight university buildings around courtyards. No open data has the outlines of the town's houses, so these remain generated along the real streets.
