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

## Why it looks off (investigation, 2026-12-07)

Controlled experiments on `main` (e6b64f3), key view `0,-2400.9,3.1416,0.02` at 1280x720, one change at a time; luma 0-255, share near black, HSV saturation of lit pixels (S), dominant hue (H) and share within 20 degrees of it (conc). Reference: **Y 91, S .68, H 25, conc 88%**; lit pier 92 / S .75, vault 74, sky in the far arch 173 / S .71, side openings 167 / S .49, deck 110 / S .53, water 77 (orange mirror over a blue body). Game: **Y 68, S .88, H 24, conc 99%**; lit pier 100 / S .84, vault 85, far sky 134 / S .78, side openings 74 / S .86, deck 68 / S .93, water 36. The hue is the reference's; the gap is saturation everywhere, a darker deck and water, a dull sky and dark side openings, and no second colour anywhere (99% of lit pixels in one hue; the reference has blue water and violet sky).

Ranked by how much of the gap each explains:

**Lighting**

1. **The interior is lit by one orange ambient colour.** The sun is on the nave's axis 0.9 degrees up: the pilaster faces are parallel to it and the deck grazed, so in the key view it lights almost nothing (sun at 4000 K or x1.5 strength: under 2 levels anywhere). Ambient off: Y 68 to 28, deck 68 to 10: the probe's capture (an orange room under an orange sky) times `k` 1.5 is about 60% of the picture and all of its colour. A neutral ambient of the same order (`ambGrey.3`): S .88 to .57. One capture pass instead of two: level -15%, saturation unchanged (the second pass is not the amplifier).
2. **The display chain**: hue-preserving curve, grade neutral: S .88 to .66 (the reference's .68), Y 68 to 78. Main's chain with the grade neutral alone: S .80.
3. **The sky's radiance** (exterior, below) feeds the ambient: brighter gold-pink-violet sky with the probe rebaked: Y 68 to 84, S .88 to .80, lit pier 100 to 114.
4. **Lamp colour**: the slot and uplight colour GOLD over the shared base is linear (1, .52, .17), about 1800-1900 K, candle light; a warm white (1, .8, .55): S -.06 at the pier. A small share, but it is what makes the uplit faces orange rather than honey.
5. **Exposure**: x1.5 reaches the reference's mean (Y 91) with S still .79; it is not the cause; once the light was fixed the composite wanted 0.15 stops less, not more.

**Texture**

6. The stone's and deck's albedo are not the cause: nearer neutral, S changes under .01. Their tone comes from the light. The ashlar's blocks (.73 x .5 m) read as brick courses against the reference's large smooth travertine blocks with faint joints; the deck's slabs as planks in the back view; a dark vertical streak down the side opening's jamb in the window view (the tall openings made it obvious).

**Water**

7. **The basin**: deep blue-green tile 0x2c6a6c under a dull sky gives near-black water. Pale aqua tile (0xa0cbcb): water 36 to 53; pale stone 55; with the bright sky in the composite 71-75, H 64-70 (the reference's 77, H 63). The water was not touched.

**Exterior**

8. **The sky**: horizon (1.25, .5, .09) and glow (1.3, .5, .06) give a dull brown-orange. Horizon (3, 1.35-1.5, .22-.3), glow (4, 1.9-2, .35-.45), a pink middle (1.5, .55, .4 at .15) and a violet zenith (.3, .26, .5): far sky 134 to 178-200 (reference 173), the side openings 74 to 109-130. Too bright a horizon washes the far arch to white; the cloud streaks (baked once from the sky) do not read as the reference's lit bands; the sun disc (about 0.95 degree) wants to be about twice as large with a broad glow.
9. **The sun's colour** 0xffa860 (linear 1, .39, .12, about 1900 K) turns the dunes red-brown and the near wall orange from the far end; 0xffc490 (about 3300 K) makes them pale peach-gold as in the reference. No effect inside in the key view.
10. **Side openings**: low arches (4.2 x 6 m under a 5.4 m spring) show a dark dune; tall narrow ones (2.6 m wide, sill .45, crown 9 m) change the key view's numbers by 1 level until the sky is bright, then they become the bright slots of the reference.

**Geometry** (by ratio from the key view): the reference's arches are taller than wide (the far opening about 1.5 : 1, the nave narrow against its height, about nine arches receding); ours 15 m crown over a 17.8 m span (0.85 : 1), five arches. The widened plan made the nave broad and low against the reference: the biggest difference in the picture's shape. Piers about .28 of a bay in both. Fog, bloom and grain change nothing here; vignette off +8.

**Composite** (uncommitted: hue-preserving chain with neutral grade, neutral fixture base, GOLD (1, .66, .34), bright sky with sun 0xffc490 and a larger disc, tall narrow side openings, pale aqua basin, exposure -0.15 stops): **Y 95 (91), S .52 (.68), H 34 (25), conc 80% (88)**; deck 93, water 71-75. The palette and brightness are near the reference's (cream stone, gold-pink sky through every opening, blue-green water carrying the sky); it overshoots into pale and slightly yellow. What only rebuilding gives: the proportions (taller, narrower, more arches), lit cloud bands and a big sun with glow, smooth large travertine blocks, paler hazy dunes with form, full silver-green olives, the near wall's flat glow. Patch and settings: `reports/study/composite.patch`, `reports/study/composite-settings.txt` (local, not in git).

## The plan

In order; each measured on the key view and across, window, back at 1280x720.

1. SYSTEM, the display chain and the fixtures' neutral base, as in `cathedral-pool.md` items 1-2 (every place changes; blind A/B). Target here: frame S about .65-.7.
2. SYSTEM, indirect light from the sky and lit surfaces (bounce bake, `feat/light-bake`) instead of one probe colour times 1.5; the sky must be final before it is baked (lessons). Target: shaded stone S about .6, deck Y about 100-110 at S about .55, vault Y about 75 at S about .8 (the reference's vault is the most saturated stone: lit by the orange arch light).
3. SCENE, sky (`js/sky.js desert`): horizon about 2.5x brighter gold, a pink middle, violet zenith, a sun disc about 2 degrees with a broad glow, the streaks lit gold from below as bands. Target: far sky Y about 170-180 at S about .7, never white.
4. SCENE, sun colour about 0xffc490 (3300 K at about 14): pale gold dunes and near wall.
5. SCENE, geometry: arches taller than wide (raise the crown toward 19-20 m or narrow the nave toward 13-14 m), more arches (about 6 m apart), side openings tall and narrow (about 2.6 m wide to about 9 m). This reverses part of the broader plan's proportions; the director decides.
6. SCENE, materials: large smooth travertine blocks (about 1.2 x .6 m and more, faint joints), pale honed deck in large slabs; the basin pale aqua tile (about 0xa0cbcb). Target water: Y about 75, the sky's orange in the middle, blue-green at the sides.
7. SCENE, lamps: slots and uplights a warm white-gold (about linear 1, .7, .4 on a neutral base), strong enough to graze each pier's full height; lanterns glowing.
8. SCENE: dunes paler with haze; olives fuller and silver-green; the near wall's flat glow.

## The art director's decisions (2026-12-07)

- **Order of work.** First the shared systems, built so a place can opt in (the hue-preserving display curve chosen per zone; indirect light from the sky and from what is lit, per zone; lamp warmth set at the fitting). In parallel the place's shape, sky, ground and materials. Then one lighting pass on the two together, judged by a blind critic against the reference.
- **Proportion: wide stays, height returns.** The owner asked for a wider, more open nave with broader bays, and the investigation found the widened nave broad and low (arches 0.85 to 1 against the reference's 1.5 to 1). Both are answered by height: the nave keeps its 17 m and its five arches 8 m apart, and the arches rise to a crown of about 22 m (1.3 to 1), softly pointed. The side openings become tall and narrow, rising to just under the springing, one per bay, so the sky lights the nave from both sides.
- **Sky.** The picture's light source. A large clean sun disc (about 2 degrees) half set on the axis with a real glow, a horizon about 2.5 times brighter in gold, lit cloud bands in orange and pink, violet-grey overhead. The ambient is baked from that sky.
- **Sun.** Pale gold (about 3300 K), not orange: the orange belongs to the sky.
- **Stone.** Large smooth blocks of pitted cream travertine with faint joints (about 1.2 by 0.6 m), pale honed slabs on the decks.
- **Lamps.** Warm white-gold (about 2700 to 3000 K): uplights grazing each pier to its full height, a glow at each springing, lanterns that glow.
- **Water.** The shared water, untuned. A pale aqua glazed tile basin (about 0xa0cbcb), as such a pool would have; the mirror follows from the bright sky.
- **Ground.** Dunes pale gold with soft form in warm haze; olives full and silver-green.

## Open defects (2026-12-07, after the investigation)

1. **One orange wash** (S .88, 99% of lit pixels in one hue): causes 1-4 above.
2. **Dull sky**, dark side openings, a small sun; cloud bands do not read.
3. **Water near black** (dark basin, dull sky).
4. **Proportions**: nave broad and low, five arches; side openings low.
5. **Stone** reads as brick courses; deck slabs as planks from the back; a dark streak down the side openings' jambs.
6. **The sunlit near wall** (from the far end) a pale flat glow; dunes red-brown and smooth beyond 10 m.
7. **Raking sun on the deck joints** draws bright lines along every joint seen close and low.

## Keep

Strict symmetry; the receding arches with the sun in the far opening; the water filling the first sight; the arch mirrored in the pool; the rhythm of urn, tree and daybed; the glowing lift doorway seen from the far end; the sealing.

## Log

- 2026-12-06: first build. Blind critic: "halfway" (camera far and high over a narrow pool, washed-out sky, flat dunes, near-black water, Gothic lancets, dull vault).
- 2026-12-06: second pass: pool widened and brought to the door, arches reshaped, stone and deck retextured, objects rebuilt, lanterns added. Merged to `main`. Not re-reviewed by a blind critic.
- 2026-12-07: rebuilt on the broader plan (17 m nave, five arches 8 m apart, 10.4 m pool, side openings); water untuned, ashlar stone, coves on the vault, olives lit as masses, dunes reshaped toward the sun. Not yet blind-reviewed.
