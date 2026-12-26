# How the real Birkat Al Mouz looks

Notes from looking at Google Earth and Street View (images from September 2024). Reference for shape, colour and proportion only: no Google image, texture or outline is used in the game, and no real person, plate, phone number or private sign is reproduced.

| Place | What to model |
|---|---|
| Ground in town | Pale **grey** gravel with cobbles and rubble heaps, a little beige dust. Dry straw-coloured tufts and grey-green bushes on open land. Mountains: brown to dark grey-brown, sharp ridges; low hills redder |
| Main road (Birkat al Mauz Rd) | Pale worn asphalt, white centre dashes, yellow edge dashes beside a parking strip. Low kerbs painted **black and yellow** at corners, plain grey elsewhere. Pavement of interlocking **pink and grey** blocks |
| Street lamps | Tall grey gooseneck. Newer ones have a half ring behind the head |
| Power lines | Dark wooden poles, four or five sagging wires, along the house street and side streets |
| Villas | One or two floors, flat roofs with parapets, a taller stair tower, white, cream, beige, some pink or yellow. Projecting entrance bays, arched windows in groups of two or three with a coloured surround, balustraded balconies over a car porch. Newer ones: plain volumes with a stone-clad panel and dark window frames |
| Compound walls | Every house. 1.8 to 2.5 m, plaster in the house colour, often with thicker posts and a cap; some block, some stone-clad with vertical joints; one type has a scalloped green canopy along the top. Patches and rain stains |
| Gates | Pressed steel, double for cars and single for people: green, brown, dark red, white. Diamonds and squares pattern. Taller gateposts, sometimes a small roof |
| Over the walls | Date palms, bougainvillea, dense dark-green trees. Water tanks and satellite dishes on roofs |
| Shops | Single-storey row, glass fronts under one deep band of large coloured signs in Arabic and English, cars parked nose-in. Newer two-storey white blocks with columns and stairs |
| Small things | Black four-wheel bins, red and white bollards, blue road signs, flower urns, parked trucks and diggers near the fuel station |
| House street | Yellow edge lines and wide gravel shoulders with no kerb. North side: long **pink painted block wall** with pilasters and a brushwood shade on top, brown door in a pebble-clad frame, then a new white wall and villa. South side: grey block wall, barred double gate, rubble heap, a thorny tree, palms behind, cars on the gravel |
| University gate | One wide flattened arch with small battlements, green lettering and a round emblem on each side, black iron gates, guard room beside it, hedges and palms. Pink-beige wall with framed panels around the campus |
| Bait Al Redidah | Pink-beige plaster, about 5 m, upper third slightly paler and set forward, **round-topped battlements** close together, rows of small holes, rubble-stone foot |
| Old quarter | White-plastered arches inside, peeling to brown mud; turquoise doors, dark palm-trunk beams, low benches |
| Trees | Umbrella-shaped acacia on open land, bushy light-green sidr or ghaf by the campus, palms everywhere |

## Building outlines

Checked in December 2026. OpenStreetMap has 151 outlines in the town, and the map uses them, with the eight university buildings around courtyards kept in `data/raw/osm-courtyards.json`. Microsoft's footprints now cover Oman but have nothing in this town, nor does the open part of GlobalBuildingAtlas. Google's terms forbid copying or tracing from Google Earth. The houses are therefore generated to match the character of each street, not house by house.

## Second survey (Street View and aerial, September 2024 images)

- **Bait Al Redidah.** Outer wall about 66 x 89 m, gate in the south wall near (-939, -1337), keep about 28 x 33 m at the north end, turned about 10 degrees, with round towers on its north-east and south-west corners. Pink-beige plaster, the top third paler and slightly forward, round-topped battlements, rows of small holes, rubble foot. Built in `landmarks/fort.ts`.
- **برج الشريعة.** Pale round tower on the hill above the falaj. OpenStreetMap has its outline at (-827, -1218).
- **Basket of dates.** Sculpture on a stone plinth beside the falaj junction.
- **Street objects.** Pairs of black skips, white recycling cages, cars under grey covers, old sofas outside, dark wooden power poles (some doubled) with sagging wires, rubble heaps, red delivery motorbikes, gas cylinders in racks, cones, red and white barriers, water coolers, benches. Placed by `landmarks/clutter.ts` and `powerLines.ts` with a seed, not surveyed one by one.
- **Near the station.** Tippers and orange diggers parked on open ground.
- **Campus streets.** Palms (`tools/build-map.mjs`) and bougainvillea hedges (`landmarks/planting.ts`). Old quarter houses have painted doors in white frames and palm-trunk beams.
- **Still to do.** Tall mud walls between the old quarter's houses, the arcade on the main road.

## Third survey (Google Earth, image of 20 February 2026, and Street View, September 2024)

Looked at for character only; densities and sizes are estimates by eye, never outlines.

| District | What it looks like |
|---|---|
| Lanes south of the palm groves, x -720 to -150, z -790 to -520 | The densest part of town. Narrow north to south lanes, houses wall to wall, plots about 14 to 20 m wide, most of the plot built on. Many **old houses standing right on the street without a yard**: one floor, clay or sand colour, small square battlements, spouts for rain below the roof, narrow arched windows with a white frame and a white grille, arched doorway, green or brown iron door. New white two-floor houses between them. Cars parked along both sides, black skips, dry bushes at the foot of the walls |
| North of the shops, x -1480 to -900, z -1330 to -1100 | Regular blocks, full: plots about 18 to 22 m, no empty ones |
| South of the shops, x -1330 to -950, z -1110 to -880 | Full blocks, slightly irregular; the hill of bare rock starts behind them |
| South-west quarter, x -1900 to -1100, z -900 to 0 | Newer and looser: two-floor white villas, about one plot in three still empty grey gravel with dry straw-coloured tufts |
| Farm road (house street) | Villas and farms alternate. Palm rows with alfalfa between them, thorny trees, low rubble banks, pink block wall opposite |
| Along the main road through the groves | Houses one deep on both sides, palms directly behind |
| Mountain road | Pale wadi gravel on the left, steel guard rail on both sides, big single lamps, brown layered rock right beside the road, leafless grey bushes |

- **Cars seen:** mostly white and silver saloons from 2004 to 2018, one white executive saloon, pickups with side stripes, box-shaped 4x4s, small blue lorry, white buses with a blue line. Orange-yellow rear and front plates.
- **Trees seen:** date palms with a skirt of dry leaves, fan palms in front gardens, thin feathery ghaf and acacia with several leaning stems, dense dark neem along walls, bougainvillea hedges in white and pink, cypress pairs by front doors.
- **Walls:** blank arches in relief on white plaster walls, dirt rising from the ground, small roofed gatehouse with a rusty ornamental door.
