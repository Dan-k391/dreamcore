# The cathedral pool (lift floor B)

Reference: [../references/cathedral-pool.jpg](../references/cathedral-pool.jpg). Zone `cP`, `js/zones/cathedral.js`, at x -2000, z 2000. State: **third build (packed-cell vault, lighting pass on the opt-in systems), not yet at standard.**

## The idea

An underground sanctuary: a still dark pool down the axis of a low hall whose columns, arches and vault are one continuous skin, like clay smoothed by hand. Dim amber sconces, a lit niche at the end. Intimate, luxurious, silent.

## The owner's brief

"A secluded indoor swimming pool surrounded by sculptural organic architecture. Smooth flowing columns and vaulted ceilings resembling carved stone or softened clay. Dim amber wall sconces, subtle turquoise underwater lighting, dark reflective water, stainless steel pool handles, and minimalist stone benches. An intimate, atmospheric, luxurious underground sanctuary."

## The reference, as conditions

- **Proportion**: a broad, low hall. The pool takes about two thirds of the width between the column rows; about four bays deep before the niche, which is close enough to be the picture's bright centre.
- **Form**: each column a thick trunk that narrows at the waist and flares into the vault with no capital; between the flares deep ovoid domes and scooped hollows that intersect; tall soft parabolic arches to side aisles; a pointed ovoid niche on the axis.
- **Light**: half-bowl wall sconces throw amber light up the wall and into the hollows above them; concealed warm light in the niche and in a few hollows; small turquoise lamps under the water. The vault is read by bounce. Real black only in the deepest recesses.
- **Material**: warm sand-beige plaster with a hand-trowelled surface; honed stone deck with a soft gloss; polished steel rails.
- **Eye**: low and close to the near end of the pool, so the water is the lower half of the picture.

## Revised plan (2026-12-07): wider, more open

The owner: "make both elevator destination rooms wider and more spacious, particularly the pools and surrounding walkways. The current proportions feel too long and narrow, creating a tunnel-like appearance. Reduce the length-to-width ratio and increase the spacing between columns to achieve a more open, elegant atmosphere while preserving the existing architectural style."

The same organic skin, sconces, niche and materials, on a broader plan:

| | As built | Revised |
|---|---|---|
| Hall (width x length) | 17.4 x 32 m (1 : 1.8) | about 25 x 27 m (near square) |
| Column rows | six pairs, 4 m apart, 7.8 m between rows | four pairs, about 6.5 m apart, about 13 m between rows |
| Pool | 5 x 20 m (1 : 4) | about 9 x 17 m (1 : 1.9) |
| Deck between pool and columns | about 1.4 m | about 2 m, clear |
| Aisle behind the columns | about 1.6 m | about 3 m, with recesses beyond |
| Crown / domes | 5.7 / 6.2 m | about 7 / 7.8 m (the vault rises with the span, so the hall stays low and broad, never squat) |
| Niche | 28 m from the lift | about 22 m, larger: the bright centre of the first sight |

With bays this wide the vault can carry what the reference has and the first build lacked: deep ovoid domes between four flares, scooped hollows over the side arches, the ceiling's sculpture readable from the door. Fewer, larger columns: each a real trunk.

## As built (2026-12-07, packed-cell vault and lighting pass, branch `feat/cathedral-light2`)

- Plan unchanged: a hall about 26 m wide (recess to recess) and 27 m long; four column pairs 6.2 m apart, rows 14.5 m apart; pool 8.8 by 16.8 m, near end rounded 2.2 m; aisles 3.3 m with three recesses a side; the niche on the axis at z 22.
- Form: the vault is cells packed against each other, no flat web. Per bay a deep nave cell (ellipsoid centred 3.5 m up, half width 6.2 m, crown 9 m; neighbours meet over the column pairs in an arris crowned 7.3 m), a side arch from the floor (6.8 m) and a large ovoid hollow over it (centred 6 m up, half width 3.3 m, crown 9 m); the hollows stop .4 m short of each other over a column, so that is a rib, not a window. Each column's flare is where its four cells meet and splits upward into their arrises. One great dome over the pool's middle (bay 8.5) stands on a ledge at 8.4 m behind a rim, its cove four strips lighting only up. The nave's low run (5.6 m), the aisles, recesses and doorway as before. The union is soft (.55) at the columns' feet and crisp (.22) from 3.8 m up (.14 frayed the thin arrises in the mesh).
- The skin: dual contouring on a 16 cm grid, half the cells mirrored. Key view 0.35 M triangles drawn in the scene pass.
- The niche: a pointed vesica cut into the end wall, its ovoid back 1.4 m deep at the floor and .5 m at the rim's sides, so the rim is a crisp edge; its bench stands inside against the back.
- Materials: plaster 0xbcb0a0 (albedo about .45, warm grey-beige; was 0xdcc8b2): a room that reflective lit itself evenly under the bounce. Deck a warm grey-brown polished stone (`honed` 0x8c7c6a, roughness .12) that carries the sconces and columns as reflections; kerb and benches a paler stone (0xc8baa6). Basin the pale grey-green render.
- Benches: a 13 cm top on a plinth set 11 cm back (a shadow under the front edge), against the recess's back; towels on every one.
- 36 fixtures, all colours linear under the zone's neutral base: half-bowl sconces (1, .47, .16, about 2100 K) on every column's nave face (8, power 55), the aisles' outer walls (6, 40) and over each recess bench (6, 16); ten turquoise lamps under the water (.06, 1, .72), 14 each, behind their lenses; the dome's cove 4 strips (1, .52, .21), 10 each, lighting only up; the niche's strip hidden low behind its bench (same colour, 70, an upward line washing the back). Zone: `curve: 'neutral'`, `lampBase: 'neutral'`, `bounce: true`, exposure .44.
- Key view (1920x1080) against the reference: mean luminance 65.5 (64), p5/p95 23/142 (34/118), near black 1.6% (.1), lit saturation .53 (.60), hue 44 (36); lit plaster 145, shaded plaster 75, deck 52 (the reference's box holds a reflection: 98), water 59 / S .32 (44 / .46), niche 91 (91).
- Cost, first view at 1920x1080 (GPU ms; the GPU shared with other jobs, minimum of several runs): about 9.8; with the zone's fixtures off 4.7: the sconces cost about 2.6, the pool lamps about 1.2 (1.65 before their range counted the water), the rest about 1.
- Photos: `screenshots/elevator/cathedral-light2/` (views.json, shots, clay, blind-key, blind-views, clay-key).

## Why it looks off (investigation, 2026-12-07)

Controlled experiments on `main` (e6b64f3), key view `-2000,1998.5,3.14159,0.08` at 1280x720, one change at a time. Numbers: display luma 0-255, share near black (luma < 16), HSV saturation of lit pixels (S), dominant hue (H, degrees) and share of lit pixels within 20 degrees of it (conc). Reference (scaled to the same frame): **Y 64, black 0.1%, S .60, H 36, conc 81%**; lit plaster 79 / S .54, the darkest plaster about 45, deck 98 / S .54, water 44 / H 142. Game: **Y 48, black 7.3%, S .72, H 37, conc 89%**; lit plaster 131 / S .68, shaded plaster 26 / S .76, deck 40 / S .82, water 37 / H 115. The hue is about right; the gap is too much saturation, too much contrast between lit and unlit (5 : 1 against about 1.7 : 1), and a yellow-green cast in the dark.

Ranked by how much of the gap each explains:

**Lighting**

1. **Indirect light: one colour, too little of it, and it carries the pool's teal into the room.** The shade is all ambient (ambient off: shaded plaster black, frame black 22%). Ambient is one capture from one probe times a hand-set `k` (.6): too low for the reference's fill, and the capture holds the bright teal pool beside the amber walls; amber plus teal makes the mustard-olive. Pool lights off: H 37 to 32, the room turns amber. Ambient as a neutral grey of the right level (`ambGrey.3`): shade 26 to 46 (reference 45), S .72 to .56, black 7.3% to 0.5%. But a uniform fill of any colour put a grey haze on the vault (composites 1-2: vault S .17-.22, flat): the fill has to come from lit plaster near the lamps (bounce), not from everywhere.
2. **The display chain** (AgX's 1.12 saturation boost, the zone's tint [1.03, 1, .93] and sat .92, the extra 0.4 S-curve): hue-preserving curve of `feat/light-display` with tint, sat and S-curve neutral: S .72 to .51, lit plaster .68 to .52 (reference .54), black 7.3% to 3.1%. Main's chain with only the grade neutral: S .63. About two thirds of the excess saturation.
3. **Lamp colour.** The fixtures' shared base 0xffedc0 (linear 1, .85, .53) times the sconce's (1, .86, .66) is linear (1, .73, .35), a candle-to-2400 K light on a daylight-balanced camera. Base neutral: S .72 to .59, lit plaster .51. The reference's sconces are amber but its plaster near-neutral: amber light on a pale surface, not a yellow light on a yellow surface.
4. **Not exposure.** x1.5 gives the reference's mean (Y 68) but lit plaster 156 (reference 79) and the shade still 39: the reference's brightness is in its fill, not its highlights. x2 and x3 clip the sconce flares.
5. **The vault has no light of its own**: the reference lights each dome and niche with concealed warm light and the sconces throw fans high up the flares; here two dome fixtures and sconce fans that end at the flare's top. Opening the vault (Geometry) dropped the vault region from 94 to 72: the new domes are dark.

**Texture**

6. The plaster albedo 0xe4caa4 (linear .78, .59, .37, saturation .53) is a yellow beige; a paler, nearer-neutral 0xdccfba: S -.06, Y +1 to +7. Small next to light and chain, but every other change lands on it.
7. The deck (honed limestone, linear .72, .56, .37, roughness .32) reads dark and saturated (Y 40, S .82 against the reference's 98, .54) because it mirrors a dark room and gets little fill; its albedo is not the cause. Its slabs still read as planks across the near deck (across view).

**Water**

8. **The basin.** Dark plaster 0x16201e gives a black mirror. A pale grey basin (0x8a9690) with the underwater lights x1.5 and neutral lamps: water turquoise (H 146-152), Y 37 to 82 near the lamps, halos round each lens. Pale basin under the yellow lamps alone: water yellow-green (H 99). Pool lights x3 with a pale basin flood the room grey-green (vault H 50-56). The water itself was not touched.

**Geometry**

9. **The near transverse arch hides the vault.** The nave's run crowns at 5.2 m against domes at 7.8 m (0.67); from the eye it crosses the frame at about 15% from the top, where the reference's first arch is above the frame and its domes fill the top third. Raised to 6.8 m, the side arches' bays 0.3 m longer (slimmer waists) and the field's blend .6 to .4: the vault and the domes between the flares show from the door, black share 7.3% to 3.5%, the ridges sharper. Still missing: the reference's waist about a third of a bay with a sudden flare (ours narrow gradually from the floor, cones), the crisp arrises where four domes meet, a clear rim to each dome.

Not causes: fog off (Y +2), bloom off or x2.5 (under 1), grain off (0), vignette off (+6, corners only). Lens fringing (fixed 0.014) not tested.

**Composite** (every proven change at once, uncommitted: hue-preserving chain with neutral grade, neutral fixture base, amber sconces (1, .6, .3) x1.4, the two dome fixtures amber x1.5, plaster 0xdccfba, pale grey basin with pool lights x1.5, raised nave arch and slimmer waists, exposure -0.45 stops): **Y 65 (64), black 0.3% (0.1), S .37 (.60), H 44 (36), conc 70% (81)**. The brightness, the shade, the water and the open vault now sit near the reference; it overshoots into a pale grey-beige: too little amber, because most of the vault's light is still the probe's even fill rather than lamp light. What only rebuilding gives: lit domes and niche coves, sconce fans reaching the hollows, crisp arrises and a dome rim, the waist-and-flare column, bright halos under the water, a pale polished deck carrying reflections. Patch and settings: `reports/study/composite.patch`, `reports/study/composite-settings.txt` (local, not in git).

## The plan

In order; each measured on the key view and three more (far-back, across, vault) at 1280x720.

1. SYSTEM, the display chain (`js/post.js` film): the hue-preserving curve of `feat/light-display`, zone tints and saturation neutral. Every place changes; lessons.md: do it first, judge by a blind A/B of every place. Target here: lit plaster S about .52, frame S about .55-.6.
2. SYSTEM, the fixtures' shared base (`lights.js uLampCol` 0xffedc0) to neutral, each fitting's own colour set at the source (amber sconce about linear 1, .6, .3: about 2200-2400 K under a warm-white balance). Every zone's fixtures change; set together with item 1 (lessons: a neutral chain needs lamps warm at the source).
3. SYSTEM, indirect light: the room's fill from what is lit (bounce, `feat/light-bake`) instead of one probe colour; the underwater lamps' teal must stay in and just above the water, not in the room's capture. Target: shaded plaster Y about 45 with S about .5-.7 amber, lit : shade about 2 : 1, vault never a uniform grey. Lessons: the bounce attempt hazed most interiors; this room's evidence says the haze comes from fill that is uniform, so the bake must keep falloff from the lamps.
4. SCENE, light: a concealed warm strip in every dome's rim and each niche (not only two), sconce fans that reach the hollows (a stronger upward lobe), the niche brighter than anything else. Target: domes Y 80-100, S about .5, H about 25-30.
5. SCENE, geometry: the nave's run crown at 6.8 m or more (the first arch above the frame from the key eye), waists about a third of a bay with a late sudden flare, the blend at about .4 with sharper dome rims. Keep: four pairs, the plan's widths.
6. SCENE, materials: plaster about 0xdccfba (pale warm grey-beige); a pale honed deck in bigger slabs; the basin pale grey plaster (about 0x8a9690) with the underwater lights about x1.5. Target water: turquoise, H 150-175, Y about 80 near the lenses.
7. SCENE: the zone's tint [1.03, 1, .93] and sat .92 removed; exposure set after 1-4 (the composite wanted -0.45 stops from .7).

## The art director's decisions (2026-12-07)

- **Order of work.** First the shared systems, built so a place can opt in (the hue-preserving display curve chosen per zone; indirect light from what the lamps really light, per zone; lamp warmth set at the fitting, not in a shared base). In parallel the room's shape and materials. Then one lighting pass on the two together, judged by a blind critic against the reference.
- **Shape.** The near transverse arches rise to 6.8 m or more so the vault is seen from the door. The columns get the reference's slender waist and broad flare. Where hollows meet there is a crisp curved arris, and each dome has a clear rim: the skin's blend is tightened until those read, and where the implicit surface cannot hold an edge the ridges are built as their own geometry.
- **Light.** Every dome and the niche get a concealed warm cove, as the reference has (a builder's cove behind the dome's rim, not a hidden point in mid-air). Sconces on every column face and in the aisles, their fans reaching the hollows. Lamps amber at the source (about 2400 to 2700 K) on a near-neutral plaster, so the room has two colours: neutral plaster and amber light.
- **Water.** The shared water, untuned. The basin is a pale honed stone, as a builder would line such a pool, and the underwater lamps are stronger and more of them: the turquoise comes from clear water over a pale lit basin.
- **Materials.** Plaster pale warm grey-beige (about 0xdccfba), hand-trowelled; deck large pale polished stone slabs that carry the lamps; benches of the same stone, towels lit by the aisle sconces.
- **No uniform fill.** Proven twice to make grey haze. Shade is filled only by light that left a lit surface.

## Open defects (2026-12-07, after the packed-cell vault and lighting pass)

1. The form in clay against the reference: the cells now crowd and the columns branch, but the columns are still slender trunks where the reference's are thick, and from the key eye the near bay's cell reads as a broad plain surface rather than a deep hollow; the reference's arrises are sharper, more of them, and sweep down into the trunks.
2. Stepped bands inside the large hollows (`hollow` view): concentric stair-steps in their bounce light. Not the solids, the dome's cove or the aisle sconces (each turned off in turn): the bounce grid's cells against the curved shell (shared, `lights.js` / `mat.js agBounce`).
3. Cost: about 9.8 GPU ms in the first view against 6.6 before the rebuild; fixture-bound (every sconce's range covers the hall at this power). Needs a shared change (light culling, or a cheaper far-fixture path); not done here.
4. Water saturation .32 against .46; the room's hue a little yellower (44 against 36).
5. The ladders read as dull grey steel in the darker room: their reflection is the probe's capture.
6. Dome rim: no beaded line seen at the deck's distance; not checked up close.

## Log

- 2026-12-06: first build merged to `main` with the sunset arcade. Rated by the art director from the key picture: atmospheric, about halfway to the reference.
- 2026-12-07: rebuilt on the wide plan (four pairs, 8.8 x 16.8 m pool, domes and hollows per bay); the tunnel is gone; vault light and shadow edges remain.
- 2026-12-07: form rebuilt (waisted columns, arrises, transverse arris at 6.8 m, rimmed domes with coves, dual-contoured skin); pale plaster, honed slab deck and basin; 38 fixtures laid out. Lighting systems still to switch on.
- 2026-12-07: the vault rebuilt as packed cells (deep nave cells, large hollows over the side arches, one great dome on a rim); plaster to albedo .45, a dark polished deck, deeper amber and stronger sconces, exposure .44; the niche a real 1.4 m recess lit from a strip behind its bench; recess benches against their backs with towels and a sconce each; a pool lamp's range above the water counts what passes the surface (shared, bounce zones only).
