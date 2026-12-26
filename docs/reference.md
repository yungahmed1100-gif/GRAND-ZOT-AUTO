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
