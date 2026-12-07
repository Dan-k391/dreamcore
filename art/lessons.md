# Lessons learned

Only what would change how the next scene is directed or built. Newest at the bottom of each section.

## Directing

- **A builder's report is not the scene.** Reports called rooms finished that a blind critic then rated "halfway". Judge the pictures.
- **A blind critic finds what the director has stopped seeing.** Given only the look bar, the reference and the photos, it named faults in a room (a broken window sky, a dark band at the walls' feet, a single-hue wash) that the director had looked at in the same pictures and passed.
- **First passes land at "halfway".** Plan for at least two art passes per scene, the second driven by a numbered defect list with a "keep" list.
- **The eye's position was the biggest single miss in the sunset arcade.** The room was right and the picture wrong because the arrival stood far from the pool and high above it. Fix the camera's relation to the subject before materials or light.
- **Say what to keep.** Second passes that were not told what worked undid some of it.
- **Describe causes, not colours.** "The vault is darker than the walls: its stone is a different tone and no slot light reaches it" gets fixed. "Make it more golden" gets a tint.
- **When the owner reports a fault at a spot, get the spot.** `G` in the game copies `x,z,yaw,pitch`; a screenshot alone cost hours of guessing.
- **A golden picture still has several hues, each with a source.** The sunset's gold sits beside a blue-violet zenith, pink cloud and turquoise water; removing every cool tone to get warmth gives a filter, not a sunset.

## Lighting

- An effect that survives switching lamps off from the page may still be a lamp (the page's settings are re-applied every frame): switch terms off in the shader (direct, indirect, one fixture, its shadow) to attribute a fault. The arcade's 'bounce grid streak' was one lantern's cage post.

- Colouring a room to match a picture with tinted fixtures and a tinted ambient gives a uniform wash that looks false from every other angle. This is the standing weakness; see [lighting.md](lighting.md).
- Light sources under the water cast their shadow maps from below the deck's edge: ragged dark bands along the walls' feet.
- A lamp placed close beside a curved surface prints a blot; lamps need room, or the surface needs light from a broader source.
- A zone that takes its ambient light from a probe baked at load shows wrong colours in shade if the sky was not final when it was baked (the lido's deck).

- **Physically right is not the same as better.** The first rework of the lighting (fittings by shape, real bounce, a neutral tone curve) passed its energy checks and every test, and a blind critic still preferred the old pictures in three places of four: real bounce at the old exposures reads as grey haze, and lamps lose their presence when the fill around them rises. Contrast between dark and bright is the look; a lighting change is judged by a blind A/B of every place against what is shipped, and ships only if it wins.
- **Do the display chain first.** It decides how every other lighting change looks. Fixing fittings and bounce under a chain that adds saturation hid what they did; replacing the chain afterwards changed every place again.
- **A whole-game look change needs the blind A/B before the last job, not after.** Three rounds of jobs were judged on numbers (saturation, hue spread, near-black share) that improved while the pictures got worse.
- Lamps' own warmth was partly supplied by the display chain; a neutral chain needs lamps set warm at the source, and literal 2700 K through a neutral chain reads deep orange.
- Looking toward a low sun, everything seen is lit by what the sun strikes behind the eye: keep the sun strong and let its bounce do the work. In the sunset arcade the faces the eye saw were edge-on to the sunlit end wall, so most of the gold had to come from a fill without blue (no violet zenith in the bounce) on a warm stone.

## Water

- **Keeping the letter of the water rule is not keeping it.** Told not to tune the water, I changed no water parameter but still measured the water against the references, had critics rank it the biggest gap, and recoloured basins four times to make it read right. The owner had to say it again: the water is not looked at; light, texture, exterior and vibe are.

- The owner's rule: the shared water is never tuned to a reference; see [water.md](water.md). Scenes built before that rule tuned basins, scatter and shimmer per pool and must be brought back.
- Every pool shares one water plane a little below ground level. A pool room cannot be put 200 m down like the hotel's portal rooms: it stands at ground level, far out.
- A few plane waves of like length added together are an egg crate. Ripples, and any detail built from a handful of sinusoids, need a broad spread of sizes.
- A gust field makes a fault come and go: photograph water at several moments before calling it clean.

## Geometry and aliasing

- A lit sliver a millimetre or two deep (a ledge under a bead, an apron's top under a cushion's edge, a door's bottom rail) draws as a dashed bright line from across a room. Do not model lit faces that thin; let a part run into its neighbour instead of ending just short of it.
- The whole-picture answer is the temporal anti-aliasing pass (`js/taa.js`), on in the plain game. It turns dashes into even thin lines; it does not excuse modelling slivers.
- A temporal pass that knows only the camera's motion blurs whatever moves on its own (a swinging door, waves, swaying grass) into its own past. It shipped on 8-frame strips that "showed no trails"; judge such a pass in motion and measure it (`tools/ghost.mjs`), not from strips.
- A regular grid (tiles, joints) seen along its diagonal at a low angle beats against the pixels; the material library's `grid` fade handles it.
- Stone coursing drawn as long thin horizontal bands reads as planks from a distance.

## Building

- An organic vault is ribs and cells: solids (columns, tubes swept along arches, a shell of domes over them) blended together, not holes punched in a mass. Built as a union of air ellipsoids the cathedral pool got fat trumpet columns and paper-thin opening edges twice.
- Portal rooms closer than about 30 m to each other darken each other: lamps are carried through any live portal end within that range.
- The lift's stops read in the order the zones register them; a new floor is one `stop(...)` call and a name.
- Parallel builders on separate branches merge cleanly if each keeps its edits to shared lists small; a shared system changed by one (the fixtures' colour) must be reconciled by hand in the other.
- `tools/serve.mjs` serves the folder it is started in, not the folder it lies in. A comparison against "old code" served from the wrong folder compares the new code with itself.
- Headless measurements are not play. Say so in every report until someone has walked the place.
