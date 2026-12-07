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

## As built (2026-12-07, the broader plan)

| | Before | Now |
|---|---|---|
| Nave | 10 m between piers | 17 m between the pilasters' faces (17.8 between the piers' faces) |
| Arches | eight, 5 m apart | five, 8 m apart, four bays; the near bay a 1.5 m strip by the lift's wall |
| Length | 40 m | 35.7 m from the near wall's face to the far opening (1 : 2.1) |
| Piers | 1.6 m | 2.2 m square, a pilaster 40 cm proud on each |
| Crown | 11 m | 15 m, rise 1.08 the half-span: broad shoulders, a small point; the far opening the same |
| Pool | 6.2 x 35 m | 10.4 x 34.6 m, from 2.7 m off the lift's door to the vanishing edge (the plan's 27 m cannot both start by the door and reach the far opening) |
| Decks | 1.6 to 2.2 m | 3.4 m by the piers, 4.1 m in the bays; a clear 2.1 m walk along the water |
| Side walls | a tall narrow window a bay | a broad arched opening a bay (4.2 m wide, sill .45, crown 6.4), sealed by an unseen pane in its depth |

- Stone: honey `limestone` ashlar, blocks about .73 x .5 m with vertical joints and block-to-block tone; decks and coping honed pale limestone slabs. Basin: deep blue-green glazed `poolTile`.
- Water: the shared system; the outdoor pools' scatter and shimmer (the bluer scatter and calmer shimmer removed).
- Light: 34 fixtures. At each of the 10 pilasters the slot at the springing, a line fixture its length washing the arch's soffit, and a narrow deck uplight 15 cm out grazing the pilaster's face (two sources, `desert.js pierLights`; the pier's middle third is lit less than by the old line, its foot and head more); a cove where the vault springs on each bay side (8), its strip behind a lip, washing up the vault; the nearer three bays' lanterns (6). The sun casts the only shadows; its map covers x 11.8 and 17 m up round the building.
- In each bay a side one group with air round it: an olive (2.6 m, 9000 leaves) in its urn by the nearer pier, a daybed before the opening, a lantern on its block a metre off the farther pier: 8 of each, strictly symmetric.
- Dunes: long slopes toward the sun, low swells close by (also in the valley under the sun's line), big dunes from about 20 m out.
- Key view: 181 draw calls, 2.74 M triangles (was 183, 2.16 M; the fuller olives and their mirror).

## Open defects (2026-12-07, after the rebuild; not yet seen by a blind critic)

1. **One orange wash.** Unchanged: the stone, vault and deck differ in brightness, little in colour, and the sky in the far opening is dull brown-orange beside the reference's bright banded gold. Waits on the lighting system and the sky.
2. **The sunlit near wall** (seen from the far end and across the nave) reads as a pale flat glow: the low sun on the axis strikes it square.
3. **Dunes**: from the side openings now layered ridges, but smooth and untextured beyond 10 m; the valley ahead from the far edge is still a near-flat plain to a flat far ridge.
4. **Water** reads near-black near the steps; the reference's blue body and orange mirror want the brighter sky.
5. **Raking sun on the deck joints** draws bright lines along every joint seen close and low.
6. The key view keeps its picture, but with five arches the receding rhythm is shorter than the reference's; the near piers and their groups fall outside the frame.

## Keep

Strict symmetry; the receding arches with the sun in the far opening; the water filling the first sight; the arch mirrored in the pool; the rhythm of urn, tree and daybed; the glowing lift doorway seen from the far end; the sealing.

## Log

- 2026-12-06: first build. Blind critic: "halfway" (camera far and high over a narrow pool, washed-out sky, flat dunes, near-black water, Gothic lancets, dull vault).
- 2026-12-06: second pass: pool widened and brought to the door, arches reshaped, stone and deck retextured, objects rebuilt, lanterns added. Merged to `main`. Not re-reviewed by a blind critic.
- 2026-12-07: rebuilt on the broader plan (17 m nave, five arches 8 m apart, 10.4 m pool, side openings); water untuned, ashlar stone, coves on the vault, olives lit as masses, dunes reshaped toward the sun. Not yet blind-reviewed.
