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
- The shops view is at about 2.97M of 3.2M triangles, and karak has needed up to 893 of 900 draw calls: new geometry there must be light.
- 10 of 979 parked cars still cannot reach a road, all of them far from the story.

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
- Two women's scans were left out (bare arms, a tattoo and an emblem). New women use the abaya and tunic models in other colours.
