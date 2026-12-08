# The cathedral pool (lift floor B)

Reference: [../references/cathedral-pool.jpg](../references/cathedral-pool.jpg). Zone `cP`, `js/zones/cathedral.js`, at x -2000, z 2000. State: **fourth build, second lighting pass (keeled ribs, light along them), not yet at standard.**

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

## As built (2026-12-07, light and structure refined, branch `feat/cathedral-light4`)

The ribs-and-cells build below, changed:

- Form: ribs thinner (radii .42 / .36 / .42 / .3 m where they branch) with a blunt keel under the round, so each soffit is a line that catches the light; blended into the shell at .5 (was 1.1), cells deeper (1.8 m over their ribs). The transverse arches rise to meet over the axis at 7.2 m in a shallow point (no hanging double bulge). Columns straight and slender (.56 m) on a small soft foot. The niche's outline a crisp point with a clean arris. Folded-under slivers of the skin (the small light-blue triangles) turned to face the air. The skin builds in about 0.87 s (was 1.7-2.1): a plain square root for Math.hypot, forward-difference gradients, the field sampled on every other node first.
- Light (exposure .21, all amber (1, .55, .22) unless said): column sconces at 2.5 m on each column's nave face (8, power 380, the fan leaning out over the nave: `dir` (-.9 across, 1 up), `cone` 1.35, `p` .7, `back` .06, lamp 12 cm off the wall), aisle wall sconces (6, 70, `cone` 1.6, `p` 1, `back` .12), recess sconces (6, 40, `back` .3, lighting the bench below), every bowl's own glow x2.5 (`bowlSconce` `glow`); a concealed strip over each of three junctions (30, (1, .58, .25)); the niche's strip low behind its bench (200, a broad upward fan); ten pool lenses, five a side, 22 cm, glow 28, lamps 26 turquoise (.06, 1, .72), `back` .7, 14 cm off the basin wall. 34 fixtures.
- Materials: plaster 0x9c9082 (albedo about .3: the bounce no longer flattens the vault), clean (macro .05, no dirt or grime); deck version A's polished honed stone 0x8c7c6a (roughness .12); basin a mid-toned grey-green render 0x6f807a; benches a plain rendered stone (no slab joints). The pool's scatter is the dark rooms' [.003, .01, .009].
- Ladders on the long sides just past the near curves (as version A), in the first sight's foreground.
- Key view (1920x1080) against the reference: mean 67 (64), p5/p95 18/134 (34/118), near black 3.0% (.1), S .58 (.60), hue 35 (36), lit plaster 86 (79), shade 52 (45), vault 75 (81), niche 83 (91), deck 37 (98), water 34 (44) at S .38 (.47).
- Cost, key view 1920x1080: GPU 8.6-9.0 ms (shared GPU). Build of the skin 0.87 s.
- Photos: `screenshots/elevator/cathedral-light4/`.

## As built (2026-12-07, ribs and cells, branch `feat/cathedral-light3`)

- Plan unchanged (hall about 26 x 27 m, four column pairs 6.2 m apart, rows 14.5 m apart, pool 8.8 x 16.8 m with its rounded near end, aisles with three recesses a side, the niche on the axis, the lift's vestibule).
- Form: a structure of ribs, not holes in mass. The field is a smooth union of solids: each column a slender core (.6 m at the waist) on a soft foot; ribs, round tubes swept along elliptic arches that spring inside each column at 1.6 m and divide upward: from each column a transverse arch crowning at 7.4 m over x 2.4 and coming down to meet its twin over the axis in a rounded hanging junction at 6.6 m; round arches along each row (5.8 m), out to the aisle wall (5.2 m), wall ribs along the aisle walls; half columns in the end walls where the end ribs land. Radii .62 / .58 / .5 / .42 m where they branch, half that where they gather into the column, kept apart low down (blend .15, a slender waist) and webbed where they branch (to .85 from 3 to 5 m). Over the ribs a shell: per cell the higher of its two pairs of edge arches, softly, plus a dome (nave cells 1.2 m, aisle cells 1.5 m), edges running along the ribs' tops; a deep dome (crown 9.9 m) over each inner nave bay, its rim crisp (.22). Ribs blend into the shell at 1.1.
- Skin: dual contouring on 16 cm, 178 k triangles, built in about 1.9 s at load; collision rasterised from the same field (walked: both decks, both aisles, between every column pair, the recesses, the water and both ladders, the niche, the doorway).
- Light, all linear under the zone's neutral base: column sconces (8, power 60), aisle wall sconces (6, 32), recess sconces (6, 14), all amber (1, .55, .22), each lamp 4.5 cm off the wall with a tight fan (`bowlSconce` o.off .3, cone 1.2, p 1.3, back .14); a strip on top of each of three transverse junctions (9, (1, .58, .25), washing the dome behind it); the niche's strip low behind its bench (46, same colour, up the back, nothing all round); eight 16 cm pool lenses, lamps 9, turquoise (.06, 1, .72), back .5. 32 fixtures. Exposure .68, fog density halved (.001).
- Materials: plaster 0xbcb0a0 unchanged; deck pale honed limestone slabs (roughness .16); basin a dark grey-green render 0x2c4642; benches single limestone blocks with 7 cm rounded edges; grab rails on the near end's curves.
- Key view (1920x1080) against the reference: mean 62 (64), p5/p95 32/117 (34/118), near black .5% (.1), S .51 (.60), hue 36 (36), lit plaster 87 (79), shade 48 (45), deck 86 (98), water 44 (44) at S .27 (.46).
- Cost, key view at 1920x1080 (GPU shared with other jobs, runs spread 8.8 to 12.3 ms): about 9; fixtures off 5.6, the 14 big sconces about 3 of it.
- Photos: `screenshots/elevator/cathedral-light3/`.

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

## Open defects (2026-12-07, after `feat/cathedral-light4`)

1. The form is now a ribbed hall (crisp ribs, slender columns); the reference's columns are thick trunks that branch like trees into broad flaring ribs with deep scooped cells between. Ours read more Gothic than organic: the flare where the ribs leave a column is modest and the cells shallow.
2. Global contrast overshoots at the ends (p5/p95 18/134 against 34/118; near black 3%): the deck (37 against 98) is dark polished stone mirroring a dark room; the reference's deck is brighter.
3. A faint ripple along the concave crease where a rib meets its cell (16 cm skin; visible up close in `sconce`).
4. Cost: about 8.6-9 GPU ms at 1920x1080. Measured: the fixtures' range threshold is the cost (raising the zone's `uFixMin` x4 gives 5.8 ms); the shader already reckons a fixture's reach through its lobe (`mat.js` fixMain: `ke = (la + bk) * k`), so the "reckoned all round" fix the brief proposed does not exist to make; the bright sconces at a low exposure reach far by design. Not changed.
5. Water still darker than the reference's luminous jade (34 against 44); the halos round the lenses are soft smears more than round glows.

## Open defects (2026-12-07, after the ribs-and-cells rebuild)

1. The vault's modelling: rib undersides and cells are lit almost only by bounce, so the upper half is an even mid beige where the reference has bright creamy rib edges over darker cells. The tight sconce fans the reference shows end low; its ribs are lit by more than that (probably wider soft up-light). Next: a second, broad and weak upward lobe per sconce, or concealed up-lights at the column heads.
2. Saturation .51 against .60 and the water's .27 against .46: the water body stays dark grey-teal, turquoise only near the lenses. The pool's registered "scattered light" ([.06, .17, .17], `pools.push`, the lido's daylight value; the dark rooms use about [.003, .01, .009]) was not touched: whether it counts as a scene condition or a water parameter is the art director's call.
3. The first sight: from the doorway (z -3.6) the near column pair stands 2.8 m ahead at 60 degrees off axis, so the near columns and the ladders sit at the frame's edges where the reference has them at a quarter of the width; the plan (kept) puts the eye too close to the first pair.
4. Stepped dark shadow edges where fixtures graze curved plaster: the recess openings (`bench-towels`), the column tops beside the sconces (`sconce`), dashes on the deck by a column's foot (`aisle`). The shared fixture shadow lookup's leak (another job).
5. Cost about 9 GPU ms against a target of 8: fixture-bound; a tight fan's range is reckoned as if it shone all round.
6. The hanging junctions read as two drips from the side (`across`).

## Log

- 2026-12-06: first build merged to `main` with the sunset arcade. Rated by the art director from the key picture: atmospheric, about halfway to the reference.
- 2026-12-07: rebuilt on the wide plan (four pairs, 8.8 x 16.8 m pool, domes and hollows per bay); the tunnel is gone; vault light and shadow edges remain.
- 2026-12-07: form rebuilt (waisted columns, arrises, transverse arris at 6.8 m, rimmed domes with coves, dual-contoured skin); pale plaster, honed slab deck and basin; 38 fixtures laid out. Lighting systems still to switch on.
- 2026-12-07: the vault rebuilt as packed cells (deep nave cells, large hollows over the side arches, one great dome on a rim); plaster to albedo .45, a dark polished deck, deeper amber and stronger sconces, exposure .44; the niche a real 1.4 m recess lit from a strip behind its bench; recess benches against their backs with towels and a sconce each; a pool lamp's range above the water counts what passes the surface (shared, bounce zones only).

- 2026-12-07: rebuilt as a structure of ribs and cells (columns, ribs swept along arches, a shell of domes over them, a deep dome per inner bay); tight sconce fans, paler amber, a glow over each junction, fog halved; a dark basin with small pool lamps; pale limestone deck; ladders on the near curves; the niche lit evenly from behind its bench; block benches.- 2026-12-07: light concentrated (column sconces higher, fans leaning out over the nave along the ribs, exposure .21, darker clean plaster), the dark rooms' water scatter, ten bigger pool lenses, version A's deck; ribs keeled and thinner, a tight crossing, straight slender columns, a crisp niche, ladders in the foreground; folded skin slivers fixed; skin built in 0.87 s.

- 2026-12-07 (pass 8, details only, main's vault kept): from the unshipped seventh pass, adapted to main's room: chunky plinth benches (46 x 62 cm, 10 cm rounded edges, 2.0 m in the recesses with larger rolled towels, 2.2 m and bare in the niche) in main's clean pale stucco (travertine read as wooden planks); alabaster sconces 24 cm at main's power and colour, glow 5 so the bowl reads as lit stone, its bottom closed round (no nub); a 50 cm coping 5 cm proud with a 3.5 cm bullnose over the water, standable through the pool's flats entry; ladder rails 1.02 m tall, 25 mm, polished, set on the coping.
- Then, on the lead's two reviews: main's niche, bench and towels restored exactly (a 3.4 m lit lancet looked good from the lift but up close was a fuzzy blob with a stair-stepped outline); its cove strip at 80, down from 200, where the band at its foot stopped clipping to white. Each column flows into the deck in a cove of its own plaster (a lathe sleeve flaring 14 cm beyond the shaft, an eased toe) ending in its own 2 cm rounded lip 3 cm proud of the shaft, its inner face falling steeply into it, so the skin's ragged line lies below the lip's sight line (a pale plinth and torus read as lamp feet; a sleeve 1 cm proud showed the scalloped intersection). The sconce bowl a plain quarter-ellipse half-bowl at any size (the fixed small cup under a larger rim read as a drip-shaped boss), glow 5.
- The first view needed nothing: main's plan already puts the near curve about 2 m ahead with both ladders in frame. Still weakest: main's niche back is lumpy where the strip grazes it; fixture shadows still step at the recess openings.