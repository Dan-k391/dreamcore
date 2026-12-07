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

## Open defects (art director's reading, 2026-12-07; no blind critic yet)

1. Fixed (`feat/fittings`): the saw-tooth shadow edges on the flares and vault came from the fixture shadows' wholly-shadowed early-out. Still: the deck at the columns' feet lacks `main`'s lamp pools and the trunks below the sconces are dimmer (the sconces light up; their glow below is held to keep wall above:below near 3); the flare just above each nave sconce clips a little (9.5% of a 400 px window round it, `main` 8.6%).
2. **The vault is soft and dim against the reference**: the domes and hollows exist but read by little light; the reference's crisp lit rims and X-shaped ridges where four flares meet are missing. Fixtures shine all round, so the sconces cannot throw light up into the hollows. Waits on the lighting work; the field could also carry sharper ridges (a lower blend between dome and hollow).
3. **Colour**: the plaster reads orange-olive, not the reference's pale sand-beige; the zone tint and one-probe ambient (lighting system) carry much of it. Trowel variation is now visible (macro .3).
4. **Benches and towels sit dim in their recesses**; the aisle sconces light the walls between them.
5. The deck's honed slabs read a little like planks from low angles.

## Log

- 2026-12-06: first build merged to `main` with the sunset arcade. Rated by the art director from the key picture: atmospheric, about halfway to the reference.
- 2026-12-07: rebuilt on the wide plan (four pairs, 8.8 x 16.8 m pool, domes and hollows per bay); the tunnel is gone; vault light and shadow edges remain.
