# Assets and licences

Everything here is free to use in this game. Originals live in `assets-src/` (not in git); `tools/assets/` turns them into `public/assets/`.

| In the game | Source | Licence |
|---|---|---|
| `people-m.glb`, `people-f.glb`: faces, bodies, clothes (also builders, courier, gardener, tourist, doctor, office and sports wear), walking, starting, stopping, turning, talking, phone, sitting and gesture motions | [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), adapted: parts recombined, robe back and collar remodelled, cloth colour cleaned | MIT, Copyright (c) Microsoft Corporation |
| `tex/*`: asphalt, gravel, ground, soil, rock, plaster, block, mud, with their height maps; `horizon.webp`: the horizon of the Goegap sky picture | [Poly Haven](https://polyhaven.com) | CC0 |
| `props.glb`: sofa, boulder, rocks, stones, shrub | [Poly Haven](https://polyhaven.com) | CC0 |
| `cars.glb`: saloons, SUV, pickup, van, muscle cars, motorcycles, lorries | Original, modelled by `tools/assets/build-cars.py`. No real brand or badge | Project's own |
| Kumma, massar, palms, doors, gates, chairs | Original, generated in code | Project's own |

`src/game/upscale.ts` adapts AMD FidelityFX Super Resolution 1.0, copyright (c) 2021 Advanced Micro Devices, Inc., MIT licence:

> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

Code libraries: three.js (MIT), n8ao (CC0), postprocessing (Zlib), Rapier (Apache-2.0). Map data: © OpenStreetMap contributors (ODbL).
