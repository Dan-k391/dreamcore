# The sunset arcade (lift floor T)

Reference: [../references/sunset-arcade.jpg](../references/sunset-arcade.jpg). Zone `dA`, `js/zones/desert.js`, at x 0, z -2400, sky `desert`. State: **open to the sky, eighth pass (sky, dunes, light, olives), not yet blind-reviewed.** The seventh pass beat the sixth about 70 to 30 with a blind critic ("the architecture clearly better"), still "halfway".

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

## As built (2026-12-07, form, sky and materials pass: wide stays, height returns)

| | Broader plan | Now |
|---|---|---|
| Nave | 17 m between the pilasters' faces | the same; five arches 8 m apart |
| Crown | 15 m (0.85 : 1) | 22 m (1.24 : 1 to the piers' faces), springing at 11.3 m, rise 1.2 the half-span: broad shoulders, a soft point; ribs and far opening the same |
| Piers | 2.2 m square, pilaster 40 cm proud | 2.1 m across with the pilaster, 2.2 m deep, 11.3 m to the springing; bay walls 1 m thick |
| Side openings | 4.2 m wide, crown 6.4 | one a bay, 3 m wide, sill .45, crown 10.75 (just under the springing), through the wall's full depth; sealed by the unseen pane in its middle |
| Vault | a half ellipse to 16.4 m | the arches' own pointed curve, from the bay walls' tops at the springing to 23.2 m |
| Pool | from 2.7 m off the lift's door | 10.4 m wide, from 2.5 m off the door (steps under the water) to the vanishing edge |
| Decks | 3.4 m by the piers, 4.1 in the bays | the same; a clear 2 m walk |

- Stone: pale cream `limestone` ashlar in great blocks 1.33 x .67 m, faint eased joints, fine pits, block-to-block tone, little dirt (the `travertine` set's bands and voids read as wood grain on walls and planks on decks: tried and dropped). Decks: pale limestone slabs 1.5 x .75 m, softly glossy; coping honed `travertine`. Basin: pale aqua glazed `poolTile` 0xa0cbcb.
- Sky (`sky.js desert`): horizon gold (3.1, 1.55, .36), a peach-rose middle (1.35, .58, .48 at .2), violet-grey zenith (.36, .3, .52), glow (4, 2, .5); the sun disc 2.5 degrees across. `streaks()`: sixteen long bands, denser low, broken in lengths, lower edges lit gold toward the sun and rose away, bodies darker mauve-grey; behind them a rose veil low in the sky away from the sun (none under 1.5 degrees, so the horizon meets the dunes' haze evenly). Sun 0xffc490 (about 3300 K) at 14; its map covers x 11.8 and 26 m up.
- Dunes (`desert.js dune()`, `sky.js dunes()`): pale gold sand, shade a soft tan lit by the zenith, haze at 1100 m, wind ripples near and 1.5 m ripples out to where they resolve; crests warped; the valley under the sun has its own layered swells pressed softly under the sun's line (near ones further under it); rings 4% apart.
- Light: 36 fixtures. Per pilaster (10): a slot at the springing washing the soffit, a narrow in-deck uplight 15 cm out (power 600, cone .22) grazing it toward the springing; a cove where the vault springs on each bay side (8); all eight lanterns lit. Strengths are the lighting pass's to tune.
- Each bay side: an olive (2.7 m, 9000 paler silver-green leaves in fuller overlapping clouds, cheaper fine twigs) in a 1.05 m urn by the nearer pier, a daybed before the opening, a lantern on its block .9 m off the bay wall and a metre off the farther pier: 8 of each, strictly symmetric.
- Key view: 180 draw calls, 2.54 M triangles (was 180, 2.74 M).

## As built (2026-12-07, lighting pass: `feat/arcade-light`)

- Systems: `curve: 'neutral'`, `lampBase: 'neutral'`, `bounce: true`; tint and saturation gone; `k` 1 (it scales only the reflections now: without it the materials' env intensity was NaN and the interior drew black); exposure .72.
- Lamps at 2600 K (`LAMP.warm`): uplights 260, a soft beam (`cone` .55, `p` 1.4, `back` .04) 15 cm off each pilaster; slots at the springing 30; coves 14; lanterns by their kit (power 3.5), now by the farther pier's side toward the walk.
- Sky: horizon (1.02, .36, .04), glow (1.55, .47, .035), middle (.47, .145, .05) at .2, zenith (.11, .06, .11), haze the horizon's; streaks lit (.77 + 2.2 sw, .22 + .66 sw, .085 - .04 sw), bodies (.14 + .12 sw, .047 + .03 sw, .034), the veil away from the sun coral. Under the neutral curve the old bright peach sky compressed toward white (far sky S .36): it is now about 2.5 times dimmer and deeper in hue, and exposure rose to meet it. Sun 0xffc490 at 5 (was 14: the end wall facing it was a white arch). Dunes: their sky light from the whole lit sky (less saturated than the horizon band), the sun's share .9.
- Form: arches, ribs, vault and side openings rise 1.05 their half-span (crown 22 m, springing 12.7 m): round shoulders, a soft point. Stone a honey cream (1.42, 1.2, .9), decks (1.44, 1.28, 1.04). Olives 3.1 m, 11000 leaves 1.6 times the size, paler bark; urns pale (dirt .2).
- Key view 1280x720: Y 85 (reference 91), S .53 (.68), conc 76% (88%); lit stone 99 / S .68, far sky 190 / S .48, side openings 117, deck 75, water 64 (blue-teal, H 86). GPU at 1920x1080: 10.2-10.7 ms against `origin/main`'s 9.8.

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

## As built (2026-12-07, golden pass: `feat/arcade-light2`)

- Why the sky read pale: under the neutral curve a saturated orange keeps its colour only while its exposed luminance stays under about .35 (its red channel at full scale; past it, toward white). The old band and glow sat over it. Now horizon and haze (.82, .255, .021), glow (.24, .09, .008), mid (.7, .23, .065) at .55, zenith (.2, .13, .2); disc 3.6 degrees, strength 4.5. Streaks: 28 bands from 1.3 degrees, lit edges (.6 + .9 sw, .2 + .45 sw, .05 - .02 sw), bodies dark near the sun (.17, .07, .035), rose-lit away (.45, .17, .11).
- The sun shafts were a grey airlight round the setting sun (the far opening's blue channel 78 against 46 without): `shaft: 0`. Sun 0xff9a4a (about 2000 K) at 2: a sun half set is weak and red; the near wall takes it orange.
- Lamps: uplights 300, amber (1, .55, .18, about 2400 K), 32 cm off the pilaster, cone .35 (at 15 cm they burnt the foot white and reached a third up); slots 70 amber, cone 1.2, aimed up and in along the soffit; coves 5 (2600 K); lanterns 7 (2600 K). Ashlar honey cream (1.42, 1.15, .8); decks (1.55, 1.38, 1.12), roughness .28. Olives 3.4 m, spread .74; daybeds on pale limed oak.
- Dunes: shade a warm tan from the low sky (little zenith), the sun's share .9, haze over 1400 m. Two kinds of rays fixed: the valley's swells had a period divided by the distance (an angular pattern), and the wind ripples ran their crests along the sun's line (under a sun 0.9 degrees up each crest drew a stripe toward it); the ripples now cross the line and fade by 6 m (25 cm) and 20 m (1.5 m).
- Key view 1280x720: Y 80 (91), S .58 (.68), conc 79% (88%); vault 107 / S .75 (74 / .89), lit pier 103 / .74 (92 / .75), far sky 152 / .78 (173 / .71), side openings 111 / .72 (167 / .49), deck 88 (110), water 60 (77). Regions: `arc-key` as before but the lit pier at x .185-.205, y .2-.55 (the old box straddled a side opening). 2.77 M triangles, 180 calls (as before); GPU at 1920x1080 9.7 ms (dd6c1f6 9.4, `origin/main` 8.5).

## As built (2026-12-07, third lighting pass: `feat/arcade-light3`)

- Why the interior read grey: the stone in shade took the sky's violet and rose (zenith, cloud bodies, the anti-twilight veil) on a cream stone, so its blue sat near its green (shaded stone B/G about .65 against the reference's .33), and a weak sun left the end wall dim. A strong sun alone moved the key view's stone only 6 levels: looking down the nave the pier faces stand edge-on to the end wall, so the wall's bounce lights what faces back toward it, not the faces the eye sees. The gold came from taking the blue out of the fill (a warm dusk zenith, warmer cloud bodies) and from a honey sandstone.
- Sun: 0xffad55 (about 2600 K gold) at 3.2 (was 0xff9a4a at 2); at 5 the end wall and the sunward faces went pale toward white at the new exposure. Exposure .92 (was .72) with the sky about 15 % dimmer to meet it: the interior up against the sky.
- Sky (`sky.js desert`): zenith (.17, .095, .038), horizon (.6, .23, .015), glow (.81, .34, .03), disc strength 2.4, mid (.53, .23, .038) at .55; no horizon haze (it washed the sun's glow off the band). Clouds drawn once on the GPU (`streaks()`, 2048 x 1024 half float, one draw): stratus on a plane 2 km up and cirrus 8 km up, warped noise with the octaves finer than a texel's footprint left out, so the dome draws them in perspective with no rings at the zenith; the cirrus's wind wanders across its field (no fans toward one vanishing point) and leaves the lowest 3-12 degrees to the stratus; lit gold toward the sun, rose away, stratus cores darker.
- Form: six frames 6.46 m apart (five bays, the length unchanged), piers 1.9 m deep, arches rising 1.15 their half-span (springing 11.8 m, crown 22 m). Ten groups of olive, daybed and lantern.
- Lamps (34 fixtures): uplights amber (1, .55, .18) 90, 40 cm off the pilaster, `cone` .8, `p` 2.5, nothing toward the deck; slots amber 40, `cone` 1.4, `p` 1.6, their slits' glow .45; lanterns 6 at size 1.5. The coves' lamps went (the fixture limit); their ledges stay.
- Materials: ashlar a honey sandstone (1.45, 1.08, .56) with the shared micro relief (`detail` 1), `macro` .2; decks honed (roughness .55); the basin a seamless blue pool plaster 0x3d7a9c (the pale tile grid showed through the mirror). Olives 7000 leaves 2.1 times the size. Dunes: the sun's share .6, the shade from the warm band, haze over 800 m.
- Key view 1280x720 (regions as the golden pass; the side opening now at x .19-.215, y .08-.28): Y 75.5 (91), S .60 (.68), conc 77 % (88); vault 90 / .82 (74 / .89), lit pier 92 / .76 (92 / .75), far sky 191 / .55 (173 / .71), side opening 114 / .68 (167 / .49), deck 86 (110), water 62 / S .20 (77 / .39). 2.75 M triangles, 180 calls; GPU at 1920x1080 8.8 ms against a558067's 9.1 (interleaved).

## As built (2026-12-07, fourth pass: `feat/arcade-light4`)

- Why it read as a filter: the third pass took every cool tone out of the sky and the fill to get gold, so stone, sky, dunes and shade shared one orange-brown hue. Each colour of the reference has a source: the sky now separates them. Dome: horizon (.55, .15, .012) red-orange, mid (.5, .22, .2) peach-pink at .42, zenith (.075, .08, .2) blue-violet (mauve between); glow (.16, .09, .004), disc 1.0 (the clouds' glare term gives the core): an orange disc, not white. Clouds keep their forms: lit undersides gold-orange toward the sun, pink away, bodies rose-mauve (cores darken by .55, not .85: no dark smears); the anti-twilight rose. The bounce bake picks up the violet zenith: shaded stone shows a touch of cool.
- Dunes: haze over 650 m turning mauve-pink away from the sun, sun's share .85 (clear lit and lee faces), a faint gold rim on backlit crests, the far ranges lower (30 and 45 m: no dark cut-out mountains), the valley toward the sun wider, its skyline dipping across the opening (never over the sun's line from either end).
- Form: eight frames 6.2 m apart (47 m nave, seven bays); the pool, decks, vault and seals lengthen with it; the sun's map at z -2377, half-sizes 11.8 x 26.5. Side openings lancets (rise 1.45 their half-width) on one honed sill slab each. An impost band 30 cm proud at each springing. A pointed archivolt (2.6 m half-width, 6.8 m, 30 cm proud) round the lift recess, its opening 45 cm wider than the recess's so the first sight stays clear.
- Lamps (40 fixtures): springing washes amber (1, .55, .18) 70 on the impost's top, 20 cm off the face, aimed up and out (cone 1.05, p 1.6), unseen from below; uplights amber 38, 25 cm off the pilaster, cone .75, p 1.2, tilted .08 into the face; lanterns of the first four bays 6 (2600 K), the farther six glow only, all 1.5 m off the farther pier (their lattice shadows at 70 cm drew ghosted stripes on the piers' sides).
- Materials: ashlar tint (1.34, 1.08, .7), `detail` .5, `macro` .25 (the deep honey tint left the neutral joints reading as raised piping); basin large `honed` slabs 0xa2dcdc; sills `honed` 0xf0d6a8. Olives 4500 leaves 3x size in 14 trees; urns pale `limestone` (`oliveUrn` takes `urnStone`); every daybed with its throw. Exposure 1.1.
- Key view 1280x720: Y 78 (91; bf8f54f 75.5), S .52 (.68; .60), conc 70 % (88; 77: the water and the upper sky now fall outside the main hue); vault 97 / .77, lit pier 61 / .68, far sky 182 / .57, deck 102, water 73 / S .21. 3.26 M triangles (bf8f54f 2.76); GPU at 1920x1080 9.5 ms (bf8f54f 9.1, interleaved).

## Proportion record (2026-12-07, fifth pass: measured, not described)

The reference's drawing, measured as fractions of its frame (x across, y down; its vanishing point at .50, .55), against ae9d4b8's (projected from its code at its key's pitch .02, horizon .514) and the game's first
sight at the lift's door (eye 1.62 m, 72 degree vertical field, 16:9) with the arrival pitched up .073 rad so its horizon sits where the
reference's does. Each ring: its pier face's x and springing y on the near face, its crown's y. Overlays: `overlay-key.png`, `lines-key.png`.

| | reference | ae9d4b8 | now |
|---|---|---|---|
| horizon (vanishing point) | .55 | .514 (pitch .02) | .55 |
| nearest ring at the frame's side: face, springing | .16, .15 | .138, off the top | .161, .172 |
| ring A: face, springing, crown | .31, .335, .00 | .285, .056, off the top | .314, .342, .00 |
| ring B | .36, .40, .145 | .347, .188, off the top | .365, .399, .148 |
| ring C | .385, .43, .235 | .381, .261, .023 | .394, .432, .232 |
| ring D | .405, .455, .29 | .403, .307, .112 (three more to .429) | .413, .453, .288 |
| far opening (far face): side, springing, crown | .415, .44, .325 | .431, .367, .227 | .418, .459, .305 |
| pool's far edge, y | .60 | .537 | .584 |
| pool's edge at the frame's side, y | .87 | .788 | .84 |
| lancet beside the first ring: x | .215-.25, crown .085 | (behind the piers) | .226-.257 (its near jamb under the first pier's side), crown .06 |

What the drawing gives in metres for the game's eye: springing .6 and crown 1.6 of the nave's half-width above the eye; rings stepping at
about .63 of the half-width (4.4 m at a 14 m nave). Built: a 14 m nave (the owner's floor), springing 6 m, crown 13.6 m (rise 1.09 the
half-span), rings 2.2 m deep, 5.5 m apart (the floor; 6.55 from the first to the second), the far opening's near face 30.75 m from the eye
and its far face 32.05 m from the wall, a 10 m pool from 1 m off the wall. The 5.5 m floor drops one ring: four nest inside the first where
the reference shows five. The eye's height: the reference's eye sits about .25 of the half-width over the water, ours .23: near enough that
the pool's edges meet the frame's sides at .84 against .87; the reference's camera is pitched up 4 degrees, the arrival is level (pitch .02),
so at the door the whole drawing sits .036 of the frame lower.

## As built (2026-12-07, fifth pass: `feat/arcade-light5`)

- Form as the proportion record; one order (the inner pilaster read as thin ribs); an impost 28 cm proud at each springing; a low elliptical
  vault from 10.6 m to 15.2 m over each bay; lancets 2 m wide, sill .45, crown 10.1, in bay walls 40 cm thick (the piers stand out past them
  as buttresses: a 1 m wall hid the lancets' sky seen aslant from the door); the first bay 6.8 m long by the lift, four of 3.3 m.
- Lamps (30 fixtures), warm gold (1, .6, .25), about 2600 K: uplights 45, half a metre off each pier's face, a broad soft beam (cone 1.5, p 3:
  no cone's edge on the stone); springing lines 16 on the impost's top along the pier's depth, aimed up and in (dir (-.7, 1), cone 1.5,
  p 1.3); ten lanterns 6 (2600 K), one each bay side at the daybed's foot.
- Sky (`sky.js desert`): horizon (.6, .2, .02), mid a peach-gold (.6, .27, .1) held to .5, zenith violet (.075, .08, .2); stratus away from the
  sun lit peach-gold over warm rose bodies, anti-twilight warmer and fainter, more stratus toward the sun; glow (.2, .08, .004); the disc 3.3
  degrees in radius at 2.2: a saturated orange, not a white core.
- Dunes: the valley under the sun's line narrows to about 3 degrees either side and opens by 17, dunes rising either side of the sun in
  hazed layers; far ranges 20 and 26 m; the 1.5 m ripples in patches.
- Materials: ashlar (1.38, 1.06, .62), wear .12, macro .1, detail .35 (less blotchy); decks (1.75, 1.55, 1.24), roughness .42. Olives 3.2 m,
  6000 leaves, a denser crown (spread .62), trunks 1.8 times thicker, urns 1.2 times wider (`oliveUrn` `girth`, `trunk`); the first bay's
  olive by the lift, out of the first sight. Exposure 1.06.
- Key view 1280x720 (`arc-key`, pitch .02; regions refitted to the new drawing, `reports/a5/regions.json`): Y 95 (91; ae9d4b8 78),
  S .55 (.68; .52), conc 76 % (88; 70); vault 97 / .79, lit pier 121 / .65, far sky 184 / .61, side opening 108 / .60, deck 146 / .55,
  water 75 / .17. 2.70 M triangles (ae9d4b8 3.25), 187 calls; GPU at 1920x1080 10.2-10.4 ms against ae9d4b8's 11.9-14.1 interleaved on a
  shared GPU (its earlier 9.5 was measured alone).

## Open defects (2026-12-07, after the fifth pass)

1. **Saturation**: the frame S .55 against .68; lit stone .65 against .75. The honey midrange is still paler than the reference's.
2. **Springing glow**: reads at each ring's foot in the first sight, weak higher up; the nearest ring's soffit can go pale near its lamp.
3. **Stone close up**: the shared `limestone` set, tuned down; no travertine ashlar set of this place's own yet.
4. **Olives**: denser and sturdier, still the kit's silhouette (an open, twiggy crown), not the reference's full rounded heads.
5. **The near sand from the far end**: looking out from the vanishing edge, the backlit sand between the platform and the far dunes shows
   bright streaks like cloud.
6. **One ring fewer** than the drawing (the 5.5 m floor); the pool's far edge .016 of the frame higher than the reference's.

## Open to the sky (2026-12-08)

The owner: "You know what, if the lighting just couldn't match, make the top hollow and only have the arches." Five lighting passes under a
closed vault were each rated halfway: lit only by lamps and a little bounce the interior went one dull orange. Taking the roof off lets the
sky light every face. A blind critic then preferred the fourth pass's many tall arches to the fifth's few squat ones (65 to 35): "the
repetition is the main thing the reference shows". So the open arcade has more, taller rings, judged at the player's level first sight.

## As built (2026-12-08, open arcade: `feat/arcade-open`)

- Form: eight free-standing rings 5.5 m apart (the first 5 m off the gate), a 14 m nave, springing 8.5 m, crown 17.25 m (rise 1.25 the
  half-span). Each ring 1.6 m deep: a voussoir band (own UVs: joints radiate on its faces, courses run along soffit and back) 2.2 m thick at
  the haunch and 1.3 m at the crown, a weathered coping 10-16 cm over it; piers 2.2 m with a plinth course and an impost wrapping face and
  back. Between the piers a side arcade 60 cm thick flush with the piers' backs: parapet and honed sill at .45 m, a pointed arch pier to pier
  springing at 5.2 m, its spandrel coped just under the rings' imposts: the row tied lengthwise, the desert framed from the decks. A side
  arcade was chosen over bare piers: free piers 8.5 m tall carrying only cross arches read unbraced and left the decks without a frame.
- The near end: a free-standing gate 11.4 m high with plinth and coping, the lift's recess and archivolt as before.
- Sealing: unseen walls in the middle of both side arcades and across the far opening, from under the water to 40 m; the gate's solids to
  40 m. 65 running jumps (every bay each side, the far edge from deck and water, the gate's corners) stay in.
- Light: the bounce bake takes the open sky on every face. Exposure 1.08. Sky horizon (.53, .176, .018), glow (.176, .07, .0035), middle
  a rose-peach (.46, .176, .115) at .5, zenith violet (.09, .085, .22): the sky between the rings rose and violet, never white. Sun 0xffad55
  at 2.6, its map over the whole platform (at z -2378, half-sizes 11 x 21). Lamps warm gold (1, .6, .25): pier uplights 32, 80 cm off the
  face tilted into it; springing lines 20; the nearer four bays' lanterns 6, the farther four glow only (40 fixtures).
- Olives 7000 leaves at 2.8 times size, spread .72: rounded heads. Sixteen groups.
- First sight (`arc-key`, 1280x720, `reports/regions.json`): frame Y 79 (91), S .67 (.68), conc 99 % (88); stone-lit 60 / .75 (92 / .75),
  overhead 101, far sky 182 / .58 (173 / .71), deck 116 (110). GPU at 1920x1080 9.25 ms, 0.67 M triangles in the main pass, against the
  closed fifth pass's 7.84 ms and 0.45 M on the same GPU (six more groups of olive, daybed and lantern, two more rings).

## Open defects (2026-12-08)

1. One hue: 99 % of lit pixels within 20 degrees; the stone in the first sight darker than the reference's (60 against 92). The sky's violet
   reaches the copings and the zenith, little of it the pier faces.
2. The low sun (0.9 degrees) lights the gate and the piers' sunward faces but throws no visible shadows across the decks: at that height its
   light on a level floor is under 2 %.
3. The gate facing the sun reads a flat pale salmon from the far end.
4. Dunes seen from the side arcades smooth and pale, little form close by.
5. Stone close up: the shared `limestone` set still.

## As built (2026-12-08, seventh pass: `feat/arcade-open2`)

- Stone: the place's own `sandstone` set (js/tex/sandstone.js; docs/materials.md): honey ashlar in 600 mm courses of 1.2 m blocks, soft
  bedding, pits and vugs, worn arrises, recessed sandy joints. Tint (1.32, 1.04, .72); copings and cornices the same set weathered.
- Each ring a wall of stone 1.6 m deep: a pointed arch in two orders (inner 1.1 m deep, 70-88 cm of voussoirs, on a shaft on the pier's face;
  outer the wall's depth, 1.1-1.4 m, stepping back over it), solid spandrels to 20 m and a cornice 32 cm proud to 20.64 m. Voussoirs one
  block each (47 segments a side: 23 stones and a keystone, about 52 cm at the soffit), joints across the soffit. Sky between the walls
  overhead; from the door the walls stack as in the reference.
- Imposts 50 cm proud with a lip; the springing lamp (12) sits behind it, aimed up the soffit: no emitter seen. Uplights 18.
- Side arcades: one lancet a bay, 2 m wide, springing 5.9, crown 7.4, sill on the parapet. Gate: three stepped archivolt orders with an
  impost band, a cornice 40 cm proud, corner pilasters, two lamps on the band in the recess (6 each). Lanterns lit in the first three bays,
  1.1 m off the piers (their cage printed a dark smear on the pier). 40 fixtures.
- Sky: zenith (.04, .05, .18), horizon (.34, .105, .007), middle (.36, .13, .08) at .36, glow (.09, .022, .0006), disc edge cos
  .9988-.99905 at 1.8; stratus thinner, crisp, under 34 degrees; cirrus pink and gold, under 45; clouds' output .55. Sun 2.5 degrees up
  (dir [0, .044, 1]), 0xffad55 at 1.9; exposure 1.5. Dunes: lee faces darker (ambient .42), the sun's share 1.05, 1.5 m ripples to 90 m,
  haze over 1400 m to .75.
- Olives `silver` (pale grey-green leaves), the farther five bays 4400 larger leaves; urns `carved` (gadroons, moulded foot and rim);
  daybeds `soft` (two crowned cushions, two pillows), throws on every other.
- First sight 1280x720 (water excluded): frame Y 68.9 (91; open arcade 79.1), S .71 (.68; .67); lit stone 50.7 / .82 (91.7 / .75; 62.6 / .75);
  far sky 173.5 / .55 (173.3 / .71; 174.5 / .63). GPU at 1920x1080 8.3 ms against 9.1-9.2 for the open arcade (interleaved), 0.67 M triangles
  in the main pass (the same).

## Open defects (2026-12-08, after the seventh pass)

1. The first sight is darker than the reference (Y 69 against 91): the spandrel walls take the sky light the open rings had.
2. The far sky round the sun is paler than the reference's (S .55 against .71): the disc and its glow still go toward cream in the curve.
3. The dunes' ripples read as streaks down the near slopes seen from the lancets; the near sand is still smooth at a few metres.
4. Close up under an uplight the stone still goes pale peach at its foot.

## As built (2026-12-08, eighth pass: `feat/arcade-open3`)

- Sky: one gradient from an orange band (horizon .34, .105, .007) through a middle (.4, .13, .04) at .32, a dusky rose veil 8-58 degrees and a
  violet veil over a soft zenith (.065, .062, .15). Cirrus all over (thinner overhead), each wisp lit gold-pink on its sunward side, a soft
  grey-violet on the far side. Sun glow (.075, .016, .0004): a hot core, a wide soft halo and a hot band under it drawn in the clouds'
  panorama; the stratus kept off the disc and off the first 2-5 degrees (straight bars), more warped.
- Dunes: ripples parallel to the dunes' crests (along the slopes' contours), 12 cm near and half a metre to 60 m, asymmetric, troughs in
  their own shade, a fine grain near; the dune profile a long windward slope to a sharp brink and a straight slip face.
- The top opened: the spandrels to 20 m replaced by haunches (plumb from each pier's outer corner to 2.4 m over the springing, then on the
  arch's curve to 55 cm over the outer order's crown) under a coping on the curve 24 cm proud.
- Stone tint (1.36, 1.24, .9): golden ochre, not brick-red. Uplights amber (1, .52, .17) at 22, 1.1 m off the face, tilted into it, cone 1.1.
  Exposure 1.65. Decks the `honed` set at 1.5 x 1 m slabs, roughness .4.
- Olives: the silver leaves drawn both sides (single-sided, half of each crown was missing), fronts outward, three tones; 5600 leaves near
  (size 2.2), 2600 far (3.1), spread .56, trunks 2.3. Drawn both sides they cost about 1 ms more than the single-sided crowns did.
- First sight 1280x720: frame Y 82.4 (91; seventh pass 68.9), S .70 (.68); lit stone 72.9 / .81 (92 / .75; 51); far sky 181 / .48 (173 / .71;
  174 / .55). 0.62 M triangles in the main pass (0.67); GPU at 1920x1080 9.8 ms against the seventh pass's 9.1 measured alternately on a
  shared GPU (the double-sided leaves; the far sand skips its ripple noise past 90 m).

## Open defects (2026-12-08, after the eighth pass)

1. The far sky round the sun is pale (S .48 against .71): the disc, its halo and the lit stratus go toward peach in the display curve.
2. Close up under an uplight the pier's foot is a pale cream; the sunward pier faces near the far end too.
3. The half-metre ripples read a little like contour lines at mid distance.
4. Frame and lit stone still under the reference (83 and 73 against 91 and 92).

## Keep

Strict symmetry; the receding arches with the sun in the far opening; the water filling the first sight; the arch mirrored in the pool; the rhythm of urn, tree and daybed; the glowing lift doorway seen from the far end; the sealing.

## Log

- 2026-12-06: first build. Blind critic: "halfway" (camera far and high over a narrow pool, washed-out sky, flat dunes, near-black water, Gothic lancets, dull vault).
- 2026-12-06: second pass: pool widened and brought to the door, arches reshaped, stone and deck retextured, objects rebuilt, lanterns added. Merged to `main`. Not re-reviewed by a blind critic.
- 2026-12-07: rebuilt on the broader plan (17 m nave, five arches 8 m apart, 10.4 m pool, side openings); water untuned, ashlar stone, coves on the vault, olives lit as masses, dunes reshaped toward the sun. Not yet blind-reviewed.
- 2026-12-07: lighting pass (`feat/arcade-light`): on the three opt-in systems, lamps 2600 K, sky deepened for the neutral curve, sun 5, arches to 1.05 their half-span, honey stone, fuller olives, pale urns. Not blind-reviewed.
- 2026-12-07: form, sky and materials pass (`feat/arcade-form`): arches to a 22 m crown, tall narrow side openings, vault on the arches' curve; bright gold sky with lit bands and a 2.5 degree sun, pale gold sun light, paler layered dunes; cream ashlar in great blocks, pale slab decks, pale aqua basin, fuller olives, 36 fixtures placed. Lighting systems not yet switched on; not blind-reviewed.
- 2026-12-07: golden pass (`feat/arcade-light2`): the sky's band put under the neutral curve's saturation limit (deep orange-gold, crisp streaks, a 3.6 degree gold sun), grey sun shafts off, a weak deep orange sun, amber pier lights (uplights further from the face, slots along the soffit), honey stone, warmer dunes, the rays on the near sand removed (valley swells and ripple orientation), fuller olives, pale daybeds. Not blind-reviewed.
- 2026-12-07: third lighting pass (`feat/arcade-light3`): a strong gold sun, the sky's clouds redrawn on real planes on the GPU, the violet taken out of the fill, honey sandstone, six softly pointed arches, a blue plaster basin, honed decks, soft amber uplights. Not blind-reviewed.
- 2026-12-07: fourth pass (`feat/arcade-light4`): the sky's colour range back (red-orange to peach-pink to blue-violet, pink-lit clouds), an orange sun, rolling hazed far dunes, eight arches over a 47 m nave, hidden springing washes, softer uplights, a turquoise slab basin, the pier ghosting (lantern lattice shadows) gone, lancet side openings, honed sills, an archivolt at the lift, stone urns. Not blind-reviewed.
- 2026-12-07: fifth pass (`feat/arcade-light5`): the form measured from the reference's drawing and overlaid (a 14 m nave, five rings 5.5 m apart springing at 6 m to a 13.6 m crown, deep flat soffits, a recessed low vault, lancets in thin bay walls), soft pier washes and springing glows in warm gold, a warm horizon all round, a 3.3 degree orange sun between dunes, smoother stone, a brighter deck, sturdier olives. Not blind-reviewed.
- 2026-12-08: open arcade (`feat/arcade-open`): vault and roof removed, eight taller free-standing rings with voussoir bands and copings, side arcades pier to pier, a free-standing gate, lit by the open sky; lamps as accents, fuller olives. Not blind-reviewed.
- 2026-12-08: seventh pass (`feat/arcade-open2`): the place's own sandstone, voussoir arches in two orders with spandrels and cornices, lancet side arcades, a moulded gate, hidden springing lamps, a cleaner sky with a hotter sun 2.5 degrees up, dunes with lee shade, silver olives, carved urns, soft daybeds. Not blind-reviewed.
- 2026-12-08: eighth pass (`feat/arcade-open3`): a continuous sunset gradient to a soft zenith with lit cirrus, a hot sun with a halo, rippled dunes with slip faces, the top opened to haunches, golden ochre stone, amber uplights, exposure 1.65, double-sided denser olives, honed deck slabs. Not blind-reviewed.
- 2026-12-08: ninth pass (`feat/arcade-open4`), the cost and five named defects: the olive leaves take only the fixtures within 5.5 m (`M` option `fixR`) and keep their crown normal on both faces (`crown`), so undersides read silvery, not black; the arrival view back under main's cost. Leaves narrow lances in sprays of opposite pairs, bark grain along the stems, stems rising from the soil. Wind ripples across one steady wind, half the contrast, gone by 35 m. A dusky mauve-rose zenith, cirrus combed into streaks and kept off the zenith, a softer sun limb, warmer deeper haze on the far ranges. Uplights 14 and 1.4 m off the piers: lit stone stays ochre. Sandstone with stronger block tones, bedding bands, weathering under courses, sparser pits. Two deck lenses light the far deck (the third bay's lanterns glow only; still 40 fixtures). Not blind-reviewed.
