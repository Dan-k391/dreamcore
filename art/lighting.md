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

## The lighting system: state and known weaknesses

To be filled in by the lighting investigation (started 2026-12-06) and kept current: what kinds of light the engine has (shadow-casting lamps, fixtures with baked shadows, the sun and sky, ambient grids and probes), what each can and cannot do physically, and the systemic faults found.

Observed in rendered scenes so far (symptoms, not yet causes):

- The cathedral pool's half-bowl sconces light the wall evenly above and below the bowl; an upward bowl should light mainly upward.
- The sunset arcade is one orange wash: stone in sun, in shade and under the vault differs in brightness but hardly in colour.
- Underwater lamps' light cast ragged dark bands along the foot of walls in the moon pool (coarse shadow maps seen from under the water); that scene worked round it with lights placed above the water.
- A lamp placed beside a globe in a vaulted corridor printed a dark blot on the curve.
- Rooms lit only by fixtures tend toward a single hue; recesses go either flat or black with little gradient between.
- The lido's dry deck in shade is navy: its ambient probe is baked before the clouds exist.
