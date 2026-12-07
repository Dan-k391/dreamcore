# Lighting

Lighting is Dreamcore's biggest visual weakness. It is fixed in the lighting system, not by colour adjustments in single scenes.

## Principles

Light behaves as its physical source would, and reveals the architecture.

1. **Source geometry decides where light goes.** A lamp lights what its opening faces. An upward half-bowl sconce lights the wall above it and the ceiling, a little of the wall beside it, and almost nothing below. A recessed slot washes the surface in front of the slot. A globe lights all round. A downlight makes a pool on the floor and leaves the ceiling to bounce light. If the lit pattern on the wall does not match the fitting's shape, the lighting is wrong.
2. **Direction.** Every lit surface should tell where its light comes from: brighter facing the source, falling off as it turns away, shadowed where something stands between.
3. **Attenuation.** Brightness falls with distance from the source as real light does: a tight bright area near a small lamp, fading smoothly. No lamp lights a whole room evenly; no hard edge where a lamp's reach ends.
4. **Colour temperature.** Lamps are warm (about 2200 to 3000 K: amber to warm white), never pure white, and consistent within a fitting type. Daylight, moonlight and light through water take their own real colours. Colour comes from sources and from what light bounces off, never from a tint laid over the room.
5. **Indirect illumination.** Most of a believable interior is lit by bounce: light from a lit wall or floor reaching what the lamp cannot see, taking the colour of the surface it left. Vaults over sunlit decks glow; the far side of a column is dim, not black; corners darken gently.
6. **Shadow softness.** Shadows are soft in proportion to the source's size and the distance from the thing casting them: sharp at contact, soft further off. Large sources (a window, a laylight, a lit wall) give broad soft shadows. No ragged or stair-stepped shadow edges.
7. **Exposure.** Each place is exposed for what the eye would adapt to there: detail kept in its important lit surfaces, real darkness where there is none. Moving between a dark and a bright place should feel like eyes adapting.
8. **Tone mapping.** Highlights roll off without clipping to flat white or shifting hue; darks keep their colour; lit materials keep their texture. Bloom only where a source is truly bright against dark, and small.

## What to avoid

- Uniform colour washes: a room one hue from floor to ceiling.
- Unnatural spotlight cones: a hard-edged disc or cone on a wall from a lamp that has no such shade.
- Excessively dark patches: black holes where bounce light would reach, ragged dark bands at the foot of walls.
- Oversaturated light: orange, teal or violet so strong the materials lose their own colour.
- Lamps that light the wrong way for their shape; light with no visible source; a visible source that lights nothing.

## How lighting is judged

In rendered pictures, against these questions:

- Can I point to the source of every bright area, and does its shape fit that source?
- Do materials keep their own colour and texture in light and in shade?
- Is the darkest part of the picture dark for a reason?
- Does the architecture read (planes, curves, depth) from the light alone?

## The lighting system: how it works (2026-12-06)

Measured with the light lab (`tools/lightlab.mjs`, docs/testing.md) and a survey of the 86 standard and lift-floor views. Code references are to `js/`.

### Kinds of light

- **Shared lamps** (`lights.js:38`): nine three.js SpotLights, decay 2 (inverse square) with a smooth cut at `dist`, penumbra 1, cone half-angle up to 1.45 rad, shared by every `lit()` emitter (`build.js:137`, the troffer's own at `props/lights.js:58`) and moved to the nine nearest as you walk. Shape: a **cone pointing one way** only; nothing behind or above it. No size. Shadows: five depth views per lamp in one atlas, filtered with a fixed 7-texel box (`shadow-shaders.js:69`): the same angular softness (about 1 degree) whatever the lamp's size or the blocker's distance. Units: `power` is three's candela; each zone tunes it by eye (14 to 640 for similar fittings at different heights; the troffer scales its own by height squared).
- **Fixtures** (`build.js` fixture(), shaded in `mat.js` fixMain): up to 40 a zone, a **point** or a **line** (a segment, power spread along it). Each may declare an **emission profile** (its `shape`, set once in the kit function): an axis, a lobe `((c - c0) / (1 - c0))^p` about it (c the cosine off the axis; the default cone of 90 degrees with p 1 is a cosine hemisphere, an opening; a smaller half-angle is a cone whose edge fades to nothing at that angle), and a `back` share glowing all round through its shade. Held in one more vec4 a fixture (`uFixD`: the axis times p, and c0 and back packed in w); none means the same in every direction. Shadowed by one 128-texel octahedral distance map per fixture, baked at load from the fixture's **centre point** (`lights.js` bakeFixtures), read as four bilinear 2 x 2 compares spread 1 to 3 texels apart: the spread grows with how far behind its nearest blocker the point lies (sharp at contact, soft away from it), and the bias with the spread and the light's slope across the surface, so grazed walls keep their light. **Emissive glass casts no shadow; an emissive shade does**: a material made with `blocks: true` (the bowl sconce's alabaster) stays out of `noCast`, so it blocks its own fitting's light, and the fitting's `back` share passes blockers within 0.25 m of the fixture (its own shade) while still shadowed beyond. A line's shadows are still cast from its middle (lines left: the baths' cove, the cathedral niche's strip, the lounge's carpet bounce).
- **Sun** (`sky.js:129`): one directional light per sky, two shadow maps (the sky's, 4096 x 8192, and a near one 16 m round the feet), a 5-texel box (`shadow-shaders.js:34`): a fixed, sharp edge (a few cm), where the real sun's penumbra grows about 1 cm per metre from the caster.
- **Emissive surfaces** (lamp glass, slots, neon, `lampOn`): seen, bloomed, and counted as glow in the ambient grid's bounce and in the probe capture; they light nothing directly.
- **Underwater lights**: `poolLight` is an ordinary point fixture 0.3 m in front of the lens, coloured per zone (the cathedral's teal); seen through the water's own pictures.
- **Through portals**: `shadow-pass.js:42` carries lamps across before three reads them; ambient bounce never crosses a portal or a door (each zone's grid knows only its own lights).

### Indirect light

- **Probe** (`lights.js:185` bake): each zone's room is captured once at load from one point (`z.probe`) into a cube map, PMREM-filtered, and used as every material's environment: diffuse ambient and reflections, times `z.k` (0.24 to 1.5, by eye). The capture is the room's average light **in the colour of whatever the probe sees**, the same everywhere in the room.
- **Ambient grid** (`lights.js:224` ambientGrid, `agWork`, read by `mat.js:120` agLight): a 0.5 m grid per indoor zone; a radiosity bake of the zone's lamps and fixtures over the colliders, 8 bounces. It does not replace the probe; it **scales** it: stored as a share of the room's mean, square-rooted, held to 0.4..1.6, **half its colour kept**, faded to 1 within 4 m of an opening (`lights.js:393`). So a corner can be at most 2.5 times darker than the room's mean, and a surface lit only by bounce takes the probe's colour, not its neighbour's. Sun and sky through windows are not sources in it. Outdoor zones have none.
- **AO** (`ao.js`, applied in `post.js:98`): screen-space GTAO multiplied into the **whole** lit colour (direct light too), with a coloured multi-bounce term whose albedo is guessed from the final pixel's own hue.

### From light to screen

- **Exposure**: a fixed number per zone (`exp`, 0.22 night hall to 0.7 lounge), mixed by where you stand over about 0.12 s (`player.js:297`). No eye adaptation, no metering.
- **Tone curve** (`post.js:179`): ACES below about a tenth of full scale, blending to an AgX curve above it with a built-in saturation of 1.12 (`post.js:172`); then the zone's saturation and **tint** (a colour multiplied over the whole frame, `post.js:180`), then an S-curve of strength 0.4 on top of the filmic curve (`post.js:181`), vignette and grain.
- **Bloom**: UnrealBloom, threshold 0.85, radius 0.95, strength per zone 0.05 to 0.4.

## The lighting system: faults, ranked

Engine faults are what a light cannot express; use faults are how places set lights up. Numbers: the lab (`reports/lighting/lab.json` when run) and the survey.

1. **The picture is one warm hue (uniform wash, oversaturation).** Median over 86 views: 97 % of lit pixels lie within 20 degrees of hue of each other, mean saturation 0.73 (a real warm interior photo is about 0.2 to 0.4). Causes, together: (a) the display chain itself adds about half again: a lab lamp whose light on neutral grey is 0.38 saturated shows at 0.58 (every fitting: +40 to +70 %), from ACES's dark end, AgX's 1.12, the S-curve on top and the AO's colour-guessed bounce (engine); (b) the probe gives every surface in a room the same ambient colour, and the grid keeps only half of its own (engine); (c) lamp colours are all one family and several places add a coloured layer over it: the sunset arcade: an orange sun (0xffa860, about 2600 K) and an orange sky as the only fill, 24 fixtures of one colour (linear 1, .52, .17, about 3200 K), and `k` 1.5 on a probe that sees only orange stone, so sun, shade and vault share one hue (no cool skylight in the shade); zone tints (cathedral 1.03/1/.93) (use).
2. **Fittings and their shape (direction and source geometry): fixed in the engine for fixtures (2026-12-06).** Before: every fixture shone equally all round and an emissive shade cast no shadow, so the half-bowl sconce lit the wall below as much as above (lab above:below 0.98), the step light up as much as down (1.1), the pool light all round. Now (lab, direct light): bowl sconce 13 (a point in the bowl, cosine hemisphere up, the bowl a shade, 5 % through the stone), step light 0 (a cone down and out, nothing above the horizon), pool light a beam out of the lens with the wall round it dark, the tulip sconce lighting up out of its open top (a shared lamp aimed up: nothing below), the arcade's pier lines replaced by the two sources they stood for (a slot at the springing washing the arch, an uplight in the deck grazing the pilaster). Left: globes made as shared lamps (`globeLamp`, the hotel `pendant`, the `batten`) are still downward cones (the shared lamps' shadow views cover one hemisphere: a later job); the tulip's glow down through its frosted glass (a shared lamp has no second component); the ambient grid's bake still treats fixtures as all round (`lights.js` agWork, being reworked).
3. **Indirect light is weak and flat where it matters (dark patches, flat recesses).** In a closed grey lab cell the zone's ambient adds 4 to 38 % to the floor; a real room of these albedos gets roughly 30 to 60 % of its light from bounce, and almost all of it on surfaces the lamp cannot see. The 0.4..1.6 clamp and the probe's single colour flatten corners and recesses, and rooms lit by few lamps go black between them (cinema 87 % near-black, car park 48 %, cathedral kerb 45 %). Fixtures hidden in domes (cathedral) stand in for bounce: light with no source.
4. **Spotlight cones and hard edges.** Every `lit()` lamp is a cone with a fixed edge: the sconce's and globe lamp's edges are 5 cm wide on the wall at 1 m, the street lamp's sharper still. A lamp beside a wall prints a disc (the hotel gallery's bench wall). Shadow softness is fixed per map (lamps about 1 degree, fixtures a 2-texel binary step, sun a few cm), never growing with the distance from the caster or the source's size.
5. **Exposure is hand-set per zone, not adapted.** 0.22 to 0.7 by eye with no metering: the cinema and car park at their exposure show almost nothing; nothing brings the eye up in a dark room or down in the lounge's sun.
6. **Attenuation is right where it is computed, and the units are not.** Floor falloff follows inverse square (lab slopes -2.5 to -4 against a bare point's -3); a line is right too. But `power` has no physical unit: each zone sets it by eye for its height (the hotel downlight, moved to a 3.5 m ceiling, barely lights the floor), so a fitting type does not keep its brightness from place to place.
7. **Colour temperature is not where the warmth comes from.** Measured on neutral grey, the lamps' light is 3200 to 3800 K (the troffer 5100 K, the arcade's line and lantern 3200 K): cooler than the 2200 to 3000 K the principles ask, yet the pictures are orange. The orange is made after the light, by the display chain, the probe's single colour and zone tints (fault 1). No fitting type carries its own temperature; each call passes a hex or a colour over the zone's 0xffedc0.

The full diagnosis, the survey's worst views and a ranked plan: `reports/lighting/diagnosis.md` of the 2026-12-06 investigation (local, not in the repository); the plan's first three: a calibrated, neutral display chain; fixtures with a direction and a shade (a front, a cone or a hemisphere, and their own glass not counted as a blocker but their shade counted); and bounce that carries its neighbour's colour and real contrast (the grid no longer clamped and half-coloured).
