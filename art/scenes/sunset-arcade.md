# The sunset arcade (lift floor T)

Reference: [../references/sunset-arcade.jpg](../references/sunset-arcade.jpg). Zone `dA`, `js/zones/desert.js`, at x 0, z -2400, sky `desert`. State: **two art passes, not yet at standard.**

## The idea

A monumental sandstone arcade standing alone in an endless desert, a long still pool down its nave, and the sun setting exactly on the axis. Vast and peaceful: the player steps out of the lift and the whole picture is there at once.

## The owner's brief

"An intimate rectangular swimming pool inside a monumental sandstone arcade overlooking an endless desert at sunset. Repeating tall arches, strong central symmetry, warm recessed architectural lighting, natural sandstone textures, elegant lounge furniture, and stone planters. Exceptionally calm, deep blue water reflecting the architecture and golden-orange sky. The environment should feel vast, peaceful, and surreal yet physically believable."

## The reference, as conditions

- **Proportion**: broad, softly pointed arches on massive square piers, one behind another; the pool more than half the nave's width; narrow decks.
- **Eye**: low and close over the near end of the water, so the mirror fills the bottom of the frame.
- **Light**: a low sun on the axis; the stone's brightest parts are the arch faces and soffits, washed from slots where pier meets arch, and the piers' feet, washed by small uplights; the vault glows by bounce from sunlit decks and water. Shade is warm tan, sunlit stone honey-gold: the same stone under different light, not one orange.
- **Sky**: a clear banded sunset: gold at the horizon, saturated orange cloud streaks lit from below, peach and rose above, violet-grey overhead; a large clean sun disc half set.
- **Ground**: layered dunes receding into warm haze, lit crests and shaded hollows.
- **Material**: pale honey sandstone or travertine in large coursed blocks with pits and block-to-block variation; pale honed deck slabs.
- **Objects**: full silver-green olive trees in big rough stone urns; low daybeds with thick cream upholstery; pierced lanterns on stone blocks.

## Revised plan (2026-12-07): wider, more open

The owner: "make both elevator destination rooms wider and more spacious, particularly the pools and surrounding walkways. The current proportions feel too long and narrow, creating a tunnel-like appearance. Reduce the length-to-width ratio and increase the spacing between columns to achieve a more open, elegant atmosphere while preserving the existing architectural style."

The same sandstone, soft pointed arches, sun on the axis and furnishings, on a broader plan:

| | As built | Revised |
|---|---|---|
| Nave between pier faces | 10 m | about 17 m |
| Arches | eight, 5 m apart | five, about 8.5 m apart (four bays) |
| Length | about 40 m (1 : 4) | about 34 m (1 : 2) |
| Piers | 1.6 m square | about 2.2 m square (the wider span needs the mass) |
| Arch crown | 11 m | about 14 m, the arch broad and softly pointed, never a lancet |
| Pool | 6.2 x 35 m (1 : 5.6) | about 10 x 27 m (1 : 2.7) |
| Decks | 1.6 to 2.2 m | about 3.5 m each side, a clear 2 m walkway in front of the furniture |
| Side openings | one tall narrow window a bay | a broad arched opening a bay, so the desert is seen from the decks |

The first sight keeps its picture: the water filling the bottom of the frame from the lift's door, five arches one behind another, the sun half set in the far opening. Wider bays let each one hold a composed group (urn and olive, daybed, lantern) with air around it.

## As built

- Nave 10 m between piers, eight arches 5 m apart, crowns 11 m; pool 6.2 by about 35 m starting 2.2 m from the lift's door, steps under the water at the near end; a vanishing edge at the far opening.
- A dune field of about 98k triangles out to 3.6 km, lit in its own shader; a sky entry `desert` with CPU-made cloud streaks.
- The sun casts the only shadows. 24 fixtures: washes up each pier face, slot lights at the springings, lanterns.
- 8 olive urns, 6 daybeds, 14 lanterns, in symmetry.
- Key view: 183 draw calls, 2.16 M triangles.

## Open defects (after the second pass, 2026-12-06)

1. **One orange wash.** Sunlit stone, shaded stone and vault differ in brightness but barely in colour, and all of it is too saturated. The reference's stone is pale honey with clear warm-to-cool variation between sun, shade and the recessed lamps. Waits on the lighting system work ([../lighting.md](../lighting.md)); then retune the stone's own albedo paler.
2. **The stone's banding reads as planks** from a distance; blocks should read as large coursed ashlar.
3. **The sky in the far opening is pale and unbanded**; the sun's glow is weak.
4. **The dunes through the side openings are a plain slab**; near ripples are too regular.
5. **Olive crowns are thin and read as dark silhouettes.**
6. **Water**: its scatter was made bluer and its shimmer calmer to match the reference. Remove both; the shared water, a believable basin and a better sky must carry it. (The reference's orange mirror in mid-pool needs the sky to be that orange.)
7. The vault is still a little darker than the ribs.

## Keep

Strict symmetry; the receding arches with the sun in the far opening; the water filling the first sight; the arch mirrored in the pool; the rhythm of urn, tree and daybed; the glowing lift doorway seen from the far end; the sealing.

## Log

- 2026-12-06: first build. Blind critic: "halfway" (camera far and high over a narrow pool, washed-out sky, flat dunes, near-black water, Gothic lancets, dull vault).
- 2026-12-06: second pass: pool widened and brought to the door, arches reshaped, stone and deck retextured, objects rebuilt, lanterns added. Merged to `main`. Not re-reviewed by a blind critic.
