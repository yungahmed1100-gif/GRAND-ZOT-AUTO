# Graphics stages 3 to 10

Stages 0 to 2 are built (quality levels, phone files, touch, upscaling, wet streets). These wait for the owner to ask.

Every stage must cost under 2 ms on the laptop and keep phones at 30 FPS.

- **3. Bounce light.** `tools/build-light.mjs` bakes one 2048 px map from `map.json` (sky openness, direction and closeness of walls). The current sun decides which walls glow. Added in `ShaderChunk.lights_fragment_end`, as `installHaze` does; one texture read per pixel. Light blends over 1.5 s at doors.
- **4. Shadows.** Replace `DirectionalLight` in `sky.ts` with three's `SunLight.js` (two cascades), adapting `shelter()` and snapping. Small props cast only nearby. If `shops` or `town` pass 900 calls, keep one wider cascade.
- **5. Air, shafts, clouds.** Sun shafts at quarter resolution before bloom, soft cones for lamps and headlights without new lights, lit cloud edges and moving cloud shadows.
- **6. Surfaces that react.** Tracks and footprints in sand through `Skids`, water spray and dust in one instanced draw, plants that sway and bend, stronger visible body roll. `carPhysics.ts` is not touched.
- **7. Materials.** The scans' occlusion channel, close-up detail, paint flakes, rain beads, soft skin light, cloth sheen. Faded beyond 25 m, off on low.
- **8. Camera look.** Slow eye adaptation within half a stop, bloom from real highlights only, slight motion blur above 60 km/h on high with a setting, barely visible colour fringing.
- **9. Movement.** Feet planted on slopes, leaning into turns, heads that look at the speaker, getting up after a fall, a stumble for light bumps. Bystanders are never hit.
- **10. Cloth.** Robes trail, react to wind and passing cars, and cling when wet.
