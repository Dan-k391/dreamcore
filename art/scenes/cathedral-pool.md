# The cathedral pool (lift floor B)

Reference: [../references/cathedral-pool.jpg](../references/cathedral-pool.jpg). Zone `cP`, `js/zones/cathedral.js`, at x -2000, z 2000. State: **second build (wide plan), not yet at standard.**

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

## As built (2026-12-07, wide plan)

- A hall about 26 m wide (recess to recess) and 27 m long (lift wall to the niche's back); four column pairs 6.2 m apart along the pool, the rows 14.5 m apart (centres); pool 8.8 by 16.8 m, its near end rounded 2.2 m; clear deck 1.7 m at a column's foot, 2.2 m at its waist; aisles 3.3 m with three recesses a side; transverse arches 5.2 m, bay crowns and domes 7.8 m, hollows over the side arches 7.6 m; the niche 3.2 m wide and 5 m tall at z 22 (about 26 m from the lift's door, 23 m from the key view).
- The skin is one smooth implicit surface (49 blended ellipsoids, the nave's and aisles' runs stretched along z, the near end cut flat by the lift's wall with its doorway carved in the same field), meshed at load on a 17 cm grid: 149k triangles, 0.5-0.63 s. Each bay is one tall ovoid over a lower nave run, so it reads as a deep dome between four flares; a scooped hollow over every side arch.
- 24 fixtures: 8 sconces on the columns' nave faces (14), 6 on the aisles' outer walls (10), each a broad fan up the flare and a soft glow round and below the bowl (`bowlSconce`, art/lighting.md; power 11 and 8); 6 turquoise fixtures (4) before 8 lenses, a forward beam with most of it all round; the niche's strip (2); concealed in the two near domes (2: the sconces light the flares, not the crowns). Exposure .7 (was .64: the sconces no longer light the floor).
- Stone benches in the six recesses and the niche, towels on two, two steel ladders. Dark polished plaster basin. Water: the shared indoor scatter, default caustics, the water's light on the walls as every pool.
- Key view (1920x1080): 127 draw calls, 1.60 M triangles.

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

## Open defects (2026-12-07, after the investigation)

1. The room is one saturated yellow-olive from floor to vault (S .72 against .60, conc 89%); causes 1-3 above.
2. Lit to shade 5 : 1 (reference about 1.7 : 1): bright flares round the sconces, black shade (7.3% of the frame).
3. The near transverse arch hides the vault from the door; the domes, when seen, are unlit.
4. The water is near black with small green dots (dark basin, weak underwater lamps).
5. The deck reads dark and orange; its slabs like planks from low angles.
6. Benches and towels sit dim in their recesses.
7. Columns read as fat cones; no crisp arrises.

## Log

- 2026-12-06: first build merged to `main` with the sunset arcade. Rated by the art director from the key picture: atmospheric, about halfway to the reference.
- 2026-12-07: rebuilt on the wide plan (four pairs, 8.8 x 16.8 m pool, domes and hollows per bay); the tunnel is gone; vault light and shadow edges remain.
