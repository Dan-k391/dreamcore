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
- A fitting's own body (a lantern's cage posts, a shade's rim) magnified onto a wall a metre or more off as a hard stepped stripe. A fitting may sit centimetres from what it lights or grazes (an uplight 15 cm from a pier, a lantern by a wall): its own body's shadow there is nearly all penumbra.

## How lighting is judged

In rendered pictures, against these questions:

- Can I point to the source of every bright area, and does its shape fit that source?
- Do materials keep their own colour and texture in light and in shade?
- Is the darkest part of the picture dark for a reason?
- Does the architecture read (planes, curves, depth) from the light alone?

## The lighting system on `main`: how it works and what is wrong with it

From the investigation of 2026-12-06 (the full account, with line references, is in `art/lighting.md` on the branch `feat/light-final`).

- **Shared lamps**: nine shadow-casting spot lights shared by every `lit()` emitter. Each is a one-way cone with inverse-square falloff; shadow edges have one fixed blur. `power` has no physical unit and is set by eye per zone.
- **Fixtures**: up to 40 a zone, a point or a line, each with a small baked shadow map (128-texel octahedral distance map) and, since `feat/fittings`, a shape (`build.js fixture(..., shape)`: `{ dir, cone, p, back }`): a lobe about `dir` that ends at `cone` and falls toward it as `p`, and a `back` share glowing all round, which passes blockers within 25 cm of the fixture (its own fitting's arm or cup). A fitting's own glowing bowl or shade casts no shadow; its profile keeps the light where the shade would. The shadow is read with a penumbra (four bilinear 2x2 compares spread 1 to 3 texels, wider the farther the point lies behind its blocker) and an early-out only for points wholly lit: an early-out for wholly shadowed ones, from four corner texels, drew the saw-tooth on the cathedral's flares and vault. The fitting's own body within .25 m is baked a second time as its share of the 7 x 7 directions round each texel (green); from .6 to 1.2 m on, fixVis leaves it out of the compares and dims by that share, so a lantern's cage posts throw a soft dimming on a wall 1.5 m off, not a stripe stepped at the texels (the sunset arcade's bay wall, `fix/bounce-steps`); nearer, its foot and block shadow as before.
- **Sun**: one per sky, two shadow maps, a fixed shadow edge.
- **Indirect light**: one capture from one probe point per zone, so a room has one ambient colour everywhere, scaled by a hand-set `k`; a coarse bounce grid only modulates it (clamped, half-coloured, without sun or sky).
- **To the screen**: a fixed exposure per zone; ACES blended into AgX with a saturation boost, then the zone's tint and saturation, then an extra S-curve.

Measured in the light lab (a dev-only room where each kit fitting is photographed and its light measured):

- Before `feat/fittings`: the half-bowl sconce lit the wall below it as much as above (ratio 0.98; a real one 5 to 20), step lights and pool lights shone all round, the hotel's tulip sconce was a downward cone. The globes still are.
- The display chain raises the saturation of a lamp's light on neutral grey from 0.38 to 0.58 and turns bright warm light toward yellow.
- Across 63 views the median picture has 93% of its lit pixels within 20 degrees of one hue.

### The fittings on `main` (`feat/fittings`, 2026-12-07)

Only the fixtures' part of the rework, on `main`'s ambient light and display chain, each fitting tuned in the lab (`node tools/lightlab.mjs`) so it lights by its shape and keeps its presence:

- `bowlSconce`: a 0.2 m line across the bowl's mouth, up, fading out just past level (`cone` 1.75, `p` .8), 30% all round through the stone (`back` .3). Lab: wall above to below 2.9, a broad fan.
- The tulip `sconce`: its shared lamp aims up out of the open top (0.2 of its power), and a glow fixture at the glass (0.35 of its power, half all round, half a broad upward lobe) lights the wall round it, above and below. Lab: 2.2 to 1 up. The cinema's at 30 (was 12) to light its dark red wall as before.
- Shared lamps fall off as 1 / (d^2 + 0.2^2) (three: 1 / max(d^2, 0.1^2); `shadow-shaders.js`): a wall at a sconce's glass is bright and readable, not a clipped blob.
- `poolLight`: 25 cm before the lens, 1.4 times its power, a broad beam (`cone` 1.4) with 70% of it all round: the lens and a patch of basin round it as on `main`.
- `stepLight`: down and out (`cone` 1.2, nothing above level). `lantern`: all round.
- The sunset arcade's piers: the slot at the springing a 1.2 m line fixture as long as the slot (60, a broad upward profile, `cone` 2) washing the arch's soffit, and a deck uplight 15 cm out (300, a narrow soft beam, `cone` .35, `p` 2) grazing the pilaster: two sources in place of the line up the face.
- Globes, pendants and battens stay shared shadow lamps.

Each fixture has a range: past where its light (`k`, before albedo and lobe) falls under 0.006 / the zone's exposure (`lights.js uFixMin`) it is skipped, fading out over the last half so no edge shows; its shadow is not looked up under three times that; the pools' mirror and underwater pictures use four times the threshold (`mat.js uFixK`, set by `water.js`). The shadow filter's wholly-shadowed early-out is back where the light is not grazing (`nd > .5`). The fixtures' data live in one float texture, four texels a fixture (`lights.js tFixP`), not in uniform arrays: three uploads a material's uniform arrays again at every draw, and the four arrays of 40 cost every view 0.3 to 1.2 GPU ms, fixtures or none (`main`'s arrays of 24 cost it too). Cost (1920x1080, GPU ms, median of 80 frames, `reports/water/gpu.mjs`; the key views median of 60, `tools/profile.mjs`):

| view | `main` (two runs) | with the fittings |
|---|---|---|
| gallery-pool | 7.35 7.91 | 6.47 6.37 |
| corridor | 2.09 2.14 | 1.81 1.71 |
| lido-top-outer | 4.05 4.32 | 3.82 3.98 |
| lido-eye-wading | 4.52 4.7 | 4.03 4.25 |
| lido-graze | 3.73 4.06 | 3.41 3.58 |
| lido-wade | 5.23 5.27 | 5.03 5.05 |
| poolhall-eye | 4.93 5.2 | 3.91 4.1 |
| vault-eye | 5.87 6.05 | 5.68 5.69 |
| hotel | 4.98 4.36 | 3.43 3.41 |
| cathedral key | 6.42 | 6.45 |
| arcade key | 7.74 | 8.48 |

 Pictures moved by at most 2.7 of 255 (mean, a view) against the fittings without the range: faint far fixture light left out in the baths, the gallery pool and the arcade.

## Opt-in systems (`feat/light-optin`, 2026-12-07)

The three shared fixes the investigation of the two lift rooms found (`art/scenes/cathedral-pool.md`, `sunset-arcade.md`), each a zone option, off by default: a zone that sets none draws exactly as before (the 55 standard views compare 0.00 against `main`). **Used by: the sunset arcade** (`dA`) **and the cathedral pool** (`cP`), all three, each judged against its own pictures. Learned there: a zone that drops `k` gets NaN reflections and a black interior (`k` still scales the probe's reflections); under the neutral curve a sky tuned under the old chain reads pale (bright colours move toward white), so the sky wants lower radiance and deeper hue with exposure raised to meet it; the bake sampled a big triangle at most 400 times and left a pool floor's cells without a material (now 4000). In a bounce zone a pool lamp's range above the water counts only what passes the surface (`mat.js` `fw`), so lamps under the water do not run over the whole room for light that is 80% absorbed.

- **`curve: 'neutral'`** (`post.js` film): the hue-preserving tone curve of `feat/light-display`: one curve on the exposed luminance, the colour scaled by it in linear light, so hue and saturation are kept and a lit coloured wall keeps its contrast; over full scale a colour moves toward its own grey, from about 2.5 stops over mid grey toward white along its hue. Its grey response is the legacy curve's (ACES toe, AgX shoulder, the 0.4 S-curve folded in), so a grey and bloom's threshold (on luminance, before the curve) mean the same under both. The zone's `tint`, `sat` and extra S-curve are neutral. The two curves are blended by the eye's share of zones that use each (`player.js mood`, as exposure): no pop at a door or on the lift. The look layer's `grade.curve` forces either. Lab (a grey and three colour patches under a troffer, HSV saturation of the linear light against the screen): grey .20 to .21, red .71 to .76, green .53 to .56, blue .45 to .50 (+.01 to +.05); the legacy curve +.07 to +.20. Cost: the film pass computes one curve (both only while blending).
- **`lampBase: 'neutral'`** (`lights.js uLampCol`): the fixtures' shared base white, not 0xffedc0, so each fixture's colour is its own. The kit fittings default by type from one table, `build.js LAMP` (blackbodies as an eye adapted to a 4000 K white sees them, linear): `warm` 2600 K (1, .618, .231) for bowl and tulip sconces and lanterns, `wash` 2850 K (1, .689, .333) for step and pool lights; a place gives its slots, coves and shared lamps (`lit()`, which carry their own colour) the same constants. Legacy zones keep every value.
- **`bounce: true`** (`lights.js bounceGrid`, `bnWork`, `agSky`; `mat.js agBounce`): the zone's indirect diffuse light is the bake of `feat/light-final` in place of the probe's capture times `k` (the probe keeps the reflections): a grid of 0.5 m cells (1 m outdoors), each the light arriving from six directions, full colour, absolute level, from the zone's lamps, fixtures (direction, profile, base), glowing surfaces, the sun and the sky through real openings, bounced 8 times. New here: light that crosses a pool's surface keeps (.05, .18, .2) (refraction spreading it over the sky above, Fresnel, the water's absorption), in the bake and in the fixture shader for the zone's pool lamps, so a pool does not colour the room; a curved shell of small triangles is solid where a cell holds over a third of a cell face of surface, grows into the cells it grazes and closes its corners; a ray that slips past a shell's corner reads the face it passed; light is marched in half-cell steps. Lab: a closed 6 x 6 m cell under a downlight against a reference radiosity: floor 1.15, ceiling 1.14 of it; the ceiling over the downlight 2.1 x its corner; a bowl sconce's bounce on the ceiling 0.27, 0.15, 0.08, 0.05, 0.04 at 0.5 to 4.5 m from its wall; a closed sphere (r 1.1 m, 9000 triangles) lit from outside: 11 % of the outside's light inside (56 % before the shell rules); a pool with an underwater teal lamp as strong as the room's sconce: the walls' light +.016 green, +.015 blue (saturation of their amber .75 to .64). Deterministic (the same grid every load). Isolated: a zone opting in changes no pixel outside it (all 55 standard views against the same code without the opt-in, cathedral pool in); its sky draw draws no shadow map (it drew the sun's and lamps' maps empty and every later bake saw no shadows: the pool hall 60 levels off; suite `light`), and the legacy grids' surface sampling still visits the opted-in zone's box so its one random stream is unchanged (the arcade a level off). No extra texture unit (the grid lives in the fixtures' atlas). Cost: only zones that opt in; with the cathedral pool and the sunset arcade both in, about 0.75 s more load on the main thread (surfaces 0.38 s, colours and skies 0.07 s, waiting 0.31 s) and 0.9 s / 1.7 s in workers; GPU per frame unchanged (cathedral key 7.66 against 7.62 ms, arcade key 9.14 against 9.44 at 1920x1080).

## The rework so far (branches, not on `main`)

Built 2026-12-06/07 and held back by the art director:

- `feat/light-fixtures`: fixtures with a direction, a profile and shades (the bowl sconce reaches 13 to 1 upward). On `main` since `feat/fittings`, retuned (above).
- `feat/light-bounce`, `feat/light-engine`, `feat/light-bake`: indirect light as a real bounce bake (full colour, absolute level, sun and sky as sources), checked within about 20% of a reference radiosity; outdoor zones included; load time back to about `main`'s.
- `feat/light-display`: a hue-preserving tone curve driven by luminance, tints and saturation boosts removed, ambient occlusion on indirect light only, lamp colour by fitting type.
- `feat/light-final`: all of it merged, full suite green.

**Verdict (art director and a blind critic, 2026-12-07): not shipped.** Compared place by place with `main`, the blind critic preferred `main` (about 3 to 1). The rework fixes the one-colour washes in the warm rooms (the sunset arcade, the pillar hall, the vestibule) and shades backlit piers correctly, but:

1. **A grey haze and lifted blacks in most interiors** (the pool rooms, the baths, the night hall, the mall, the cathedral): the bounce fills the air between lamps and windows evenly, and exposures were raised to compensate. Dark-against-bright, the game's look, is weakened.
2. **Lamps lost their presence**: sconces light a sliver above themselves and the wall around them goes dull; underwater pool lights vanished; glowing arch ends and lamp pools went dead.
3. **Colour drift** to pink and salmon (the metro's yellow line, the corridor's wall, the lounge's sun patch).
4. Blown patches (the backrooms' wall), a sun shaft like smoke (the lounge), black at the end of a passage (the baths' reveal).

What this taught is in [lessons.md](lessons.md). The next attempt starts from `feat/light-final` and must win a blind A/B against `main` in every place before it ships.
