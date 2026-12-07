# The cathedral pool (lift floor B)

Reference: [../references/cathedral-pool.jpg](../references/cathedral-pool.jpg). Zone `cP`, `js/zones/cathedral.js`, at x -2000, z 2000. State: **first build, not yet at standard.**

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

## As built

- A hall 17.4 m wide and 32 m long; six column pairs 4 m apart; pool 5 by 20 m with a rounded near end; the niche about 28 m from the lift.
- The skin is one smooth implicit surface (49 blended ellipsoids), meshed at load: 128k triangles, about 0.5 s.
- 12 sconces on the columns and 4 in the aisles, 4 turquoise fixtures under the water, concealed strips in the niche and two domes: all 24 of the zone's fixtures.
- Three stone benches, rolled towels, two steel ladders. A dark polished plaster basin.
- Key view: 125 draw calls, 1.43 M triangles.

## Open defects (art director's reading of the key picture, 2026-12-06; no blind critic yet)

1. **Too long and too narrow in feel**: a tunnel of repeating arches. The reference is a broad low hall of about four bays; ours has six and the niche is a small far-off shape. Shorten, widen the nave against the pool, bring the niche near.
2. **The vault is a web of transverse ridges**, not the reference's intersecting ovoid hollows and domes: the ceiling's sculpture is the scene's identity and is too tame.
3. **Lighting**: the room is one olive-amber wash; the sconces light the wall evenly above and below their bowls instead of mainly upward; the vault is lit by nothing identifiable; recesses go flat. Waits on the lighting system work ([../lighting.md](../lighting.md)).
4. **The plaster is darker and greener than sand-beige** and shows little trowel variation.
5. **Benches and towels sit unlit in their recesses.**
6. **Water**: remove any per-pool water setting; the basin's finish stays. The mirror will follow from a brighter, better-lit vault.

## Log

- 2026-12-06: first build merged to `main` with the sunset arcade. Rated by the art director from the key picture: atmospheric, about halfway to the reference.
