# Props reference

Objects (props) are built in kits, one file per group in `js/props/`, each with the material family file its agent owns in `js/tex/`. Places (`js/zones/<place>.js`) call kit functions instead of building objects inline.

| Group | Kit | Materials |
|---|---|---|
| lights | `js/props/lights.js` | `js/tex/light.js` |
| metalwork | `js/props/metalwork.js` | `js/tex/metal.js` |
| garden | `js/props/garden.js` | `js/tex/wood.js` |
| play | `js/props/play.js` | `js/tex/plastic.js` |
| structure | `js/props/structure.js` | `js/tex/mineral.js` |

Imports: a kit imports `three`, `js/core.js`, `js/build.js` and `js/mat.js`; never a place, never another kit. Places import kits.

## A kit function

The pattern is `wheelStop` in `js/props/structure.js`.

- **Signature** `thing(z, x, y, zc, ry = 0, o = {})`: the zone, where the object's origin lands (feet on the floor at height `y`), its turn about the vertical (`rotateY(ry)`), and options (size, colour, variant: `on`, `dead`, `open`...). Things that span two points (a railing run, a pipe run, a kerb) take `(z, [[x, y, zc], ...], o)` instead.
- **Own frame**: build about the object's own origin, feet at y 0, front toward +z; set it in the world with `put(g, x, y, zc, ry)` (`js/build.js`).
- **Geometry** goes through `add(mat, g)` (box-projected UVs in metres) or `add(mat, g, true)` (own UVs, for grain and brushing), so it merges into one mesh per material: get materials with `M(z, name, options)`, the same call returns the same material. A separate `Mesh` only for what moves or must be its own (a loose ball, a ring).
- **Solids**: the function registers its own, as [building.md](building.md) describes: `solidAt(x, y, zc, ry, cx, cy, cz, w, h, d)` for a box in the object's own frame, `round(...spot(x, zc, ry, px, pz), r, y1, y2)` for a post or trunk, `solid()` for an upright box. Seats, treads and tops you can stand on are solid; thin rails above step height block.
- **Light**: a fitting that lights the room registers it the way the existing ones do: a shadow-casting lamp with `lit(z, x, y, zc, power, to, angle, dist, color, glow)` (glow: the luminance of its glass when the fitting shows one, so no reflection of the lamp is brighter than it; the lift's laylight) or `emitters.push(...)` as `lamp()` does (shared nine shadow lamps, nothing extra per fitting); a soft unshadowed one with `fixture(z, x, y, zc, power)`. Warm colours only, never 0xffffff. `o.on === false` draws it dead and registers nothing.
- Each kit also exports `yard(plot)`, which lays out one of each of its objects (and variants) in its plot of the dev yard.

Moved here from `js/build.js`, signatures unchanged: `lamp` and `post` (lights), `doorway` and `ladder` (metalwork). Their callers are listed below; the place agents swap them for the new kit objects.

## The yard

`js/zones/yard.js`, loaded only with `?dev` (as the showroom is), at x -700..-620, z -700..-684. One hall, 7 m tall, light plaster walls and a light concrete floor. Each group has a bay 16 m wide: its plot (14 x 8 m) at the back, an 8 m aisle in front to stand in. Two warm ceiling panels over the plot, one over the aisle, and a key high at the front right; the back left 3.6 x 3.5 m corner of each plot is dark (walls, floor, ceiling) for judging a lamp alight.

`yard(plot)` gets `plot = { zone, x, z, w: 14, d: 8 }`: the plot's corner with the smallest x and z, floor at y 0, plot spanning x..x+14 and z..z+8, the viewer on the +z side looking toward -z. The dark corner is x..x+3.5, z..z+3.5.

| Group | Zone | Plot | Whole plot (`#x,z,yaw,pitch`) |
|---|---|---|---|
| lights | yd0 | x -699..-685 | `#-692,-685,0,-0.2` |
| metalwork | yd1 | x -683..-669 | `#-676,-685,0,-0.2` |
| garden | yd2 | x -667..-653 | `#-660,-685,0,-0.2` |
| play | yd3 | x -651..-637 | `#-644,-685,0,-0.2` |
| structure | yd4 | x -635..-621 | `#-628,-685,0,-0.2` |

Plot z is -700..-692 for every group. Views files: `tools/yard/<group>.json` for `node tools/shots.mjs <out> --views tools/yard/<group>.json`; each starts with the whole plot (from 1.2 m higher, `lift`); add a close view (arm's length) and a far view (about 6 m) per object. `tools/yard/structure.json` has the wheel stop's as the example.

## Kit functions

Every function takes the zone `z` first; "(x, y, zc, ry, o)" below means `z, x, y, zc, ry = 0, o = {}`. A run of points is `pts` = `[[x, y, z], ...]`. Each kit also exports `yard(plot)`; lights, metalwork and play export `cost`, structure `tally`. Options listed are the main ones: read the comment above the function for the rest.

### lights (`js/props/lights.js`)

| Function | Arguments | Builds |
|---|---|---|
| `troffer` | (x, y, zc, ry, o: w, l, on, power, seed) | recessed ceiling panel (600 x 1200 default) with its light; y is the ceiling underside |
| `lamp` | (z, x, zc, h, on, power) | old helper: a `troffer` on the 60 cm grid |
| `batten` | (x, y, zc, ry, o: l, on, power) | surface T8 tube in a pressed-steel channel with lampholders and clips |
| `opalPanel` | (x, y, zc, ry, o: w, l, on, power) | surface opal diffuser panel in a mitred aluminium frame |
| `streetLamp` | (x, y, zc, ry, o: metal, glass, on, power, reach, globe) | crook-neck cast-iron park lamp, or a globe on top |
| `post` | (mat, globe, x, y, zc, ax, az, power, zone) | old helper: a `streetLamp` reaching (ax, az) |
| `globeLamp` | (x, y, zc, ry, o) | `streetLamp` with a globe on top |
| `mastLamp` | (x, y, zc, ry, o: h, heads, on, power, reach) | tall car-park mast on a base plate with LED lanterns on an arm |
| `sconce` | (x, y, zc, ry, o: on, power) | wall light: swan-neck arm and etched glass tulip |
| `stepLight` | (x, y, zc, ry, o: on, power) | small cast brick light with a louvred eyelid, for steps and passages |
| `bowlSconce` | (x, y, zc, ry, o: on, power, col, r) | alabaster half bowl on the wall, open at the top, its lamp hidden inside: a vertical line fixture washes the wall up and down |
| `poolLight` | (x, y, zc, ry, o: on, power, col, emit, d) | underwater niche light with a fluted lens (col: its fixture's colour; emit: the lens's glow) |
| `neonSign` | (x, y, zc, ry, o) | neon tube sign on standoffs with its transformer lead |
| `lantern` | (x, y, zc, ry, o: on, power) | pierced brass hexagonal lantern (diamond lattice over a warm frosted chimney), tented roof and ring; power: a fixture |
| `rockLamp` | (x, y, zc, ry, o: on, power, col, r) | wall lamp hidden behind a rough sandstone stone on a pin, 6 cm off the wall: two small amber (about 2400 K) sources between, one up the wall, one down; origin on the wall's face, front out |
| `groundUplight` | (x, y, zc, ry, o: on, power, col, tilt) | small uplight recessed flush in the paving (bronze bezel, frosted lens) grazing a pier or wall from its foot; set about 10 cm from the face, front toward it |

### metalwork (`js/props/metalwork.js`)

| Function | Arguments | Builds |
|---|---|---|
| `door` | (x, y, zc, ry, o: open, leaf, frame, color, leafMat, openable, swing, kind) | door in a frame with handle, hinges, closer and kick plate; `leaf: false` is the frame alone; `openable: true` returns a double-acting door (`pivot`: centre pivot with top and bottom pivot plates, the floor spring's cover plate, a brush seal in a slim carrier round the jambs and head instead of a stop, kick plates both faces, no hinges or closer) that starts shut and on E swings `swing` rad (1.5) away from whoever pressed, solid all the way, sounding `kind` ('metal' or 'wood'); `pivot: true` alone with `leaf: false` is its plain frame; `copy: d` makes it `d` seen through a portal (built at `via(end, ...)`, moved with `d`; the end's plane through the frame's middle; each leaf face then lit from the copy on its side, building.md Portals); `leafMat` replaces the painted leaf (the hotel's: `M(z, 'veneer', { swap: 1 })`, stained walnut) |
| `doorway` | (mat, leaf, x, y, z, ry, open) | old call: a `door` tinted like the two materials |
| `liftDoor` | (x, y, zc, ry, o: depth, plate) | a 1930s lift doorway: two brass leaves that slide apart into the wall (meshes of their own, solids following), the reveal lined in brass `depth` deep (0.3), a grooved sill, the architrave, a floor dial over it and (unless `plate: false`) a call plate; origin on the back plane of the reveal (where a lift stop's portal end goes), the room on +z; the room builds the wall round its 1.1 x 2.25 m opening, jambs at least 0.6 m wide behind the face so the leaves vanish. Returns a handle: `set(f)` 0 shut .. 1 open, `needle(v)`, `call(on)`, `labels(texts)` (once, before merge), `at` (the call plate's world point). As a lift stop: `stop(id, nameKey, liftDoor(...), shaft)` (building.md, The lift); the hotel lift lobby's east and west pairs are both stops |
| `lettering` | (z, texts) | engraved lettering: one canvas atlas material, `(i, w, h) => [mat, plane]` for the i-th text (2:1 cells) |
| `poolLadder` | (x, y, zc, ry, o) | stainless pool ladder with ribbed treads, rails clamped, bumpers on the wall; registers itself in `ladders` (its zone, the way up and the deck height y), so it climbs from any side of any pool, and on a dry block too (tools/test.mjs climbs every registered one) |
| `ladder` | (x, zc, mat) | old call: a `poolLadder` on a pool's east edge |
| `railing` | (pts, o) | tubular handrail: continuous top rail, posts on base plates, mid rail |
| `bollard` | (x, y, zc, ry, o) | painted steel tube bollard with domed cap and base plate |
| `drain` | (x, y, zc, ry, o: l, w) | slot-grate linear drain in an angle frame, flush with the floor |
| `shutter` | (x, y, zc, ry, o: w, h, open, color, hood) | roller shutter with guides, bottom bar and coil box |
| `vent` | (x, y, zc, ry, o: w, h) | wall vent grille with raked blades over a dark duct |
| `pipeRun` | (pts, o: off, to) | pipe along points with flanges, and clamps on drop rods to the wall |
| `signPost` | (x, y, zc, ry, o: w, ph, top, color) | post with a blank aluminium plate on channel rails and band clamps |
| `bin` | (x, y, zc, ry, o: color) | round wire-mesh litter basket on three legs |

The terrace court's blue sky door (`js/zones/terrace.js`) is one `door(..., { openable: true })` with copies in a chain (`copy:`): its west face links to the sky stair's door, its east face to the blue door standing open on the field's grass (`js/zones/field.js` builds that one openable, white frame and its own deeper blue, on a level precast pad the turf is graded to; `terrace.js` finds it in `doors` and adds it to the chain). One leaf, three copies, starting open at the full 1.5 rad (at the field door's old 1.2 the leaf stood in the walking line); every copy is the double-acting pivot door, so the field door lost its butt hinges, closer and threshold; `stepDoors` swings, reshades and blocks on every copy, and the notice and sounds use the copy nearest the eye (`mine()` in `player.js`). The link joins two skies (docs/building.md, portals).

### garden (`js/props/garden.js`)

| Function | Arguments | Builds |
|---|---|---|
| `parkBench` | (x, y, zc, ry, o: length, iron) | timber slat bench on cast-iron ends, bolted |
| `mallBench` | (x, y, zc, ry, o) | backless hardwood-batten bench on tube steel frames (1.8 x 0.42 m) |
| `palmPlanter` | (x, y, zc, ry, o) | terrazzo round planter with mulch and a palm |
| `pottedPlant` | (x, y, zc, ry, o) | moulded pot with mulch and three palm canes |
| `lounger` | (x, y, zc, ry, o) | poolside timber lounger with a raised slatted back |
| `oliveUrn` | (x, y, zc, ry, o: height, leaves, urnColor) | rough-hewn stone urn with soil and a small olive: twisting twin stems, limbs and twigs, ~2600 narrow leaves (grey-green and silver, two materials) |
| `datePalms` | (z, list, o: bark, leaf) | date palms, instanced: list `[[x, y, z, height, leanX, leanZ]]`; a stem clad in the diamond lattice of old frond bases, 44-51 long stiff fronds from a spear to arched under |
| `daybed` | (x, y, zc, ry, o: throw) | low teak daybed with a thick cream mattress, raked back cushion and bolster; o.throw: a folded oatmeal throw |
| `picnicTable` | (x, y, zc, ry, o) | boards on bearers with splayed legs, braces, bolted |
| `fence` | (pts, o: span) | low timber post-and-rail fence with capped posts |
| `boulder` | (x, y, zc, ry, o: r, s, seed, hollow, mat) | weathered pale sandstone boulder (`rockGeo`: fracture faces, bedding grooves, sand in its hollows and drifted round its foot); `hollow`: a basin of soil worn in its top, a planter; solid as a post inside its girth; returns its top's height |
| `dryTuft` | (x, y, zc, ry, o: r, n, w, seed) | round mop of fine dry golden grass blades from one crown (n blades, w their width times); not solid |

### play (`js/props/play.js`)

| Function | Arguments | Builds |
|---|---|---|
| `swingSet` | (x, y, zc, ry, o: color) | A-frame swing set with chains and rubber seats |
| `slide` | (x, y, zc, ry, o: color, deck, frame) | playground slide: deck, ladder, rails and moulded chute |
| `roundabout` | (x, y, zc, ry, o) | 1.6 m moulded-panel deck on a steel frame with grab rails |
| `springRider` | (x, y, zc, ry, o) | heavy coil spring between cast cups under a moulded cover |
| `beachBall` | (z, r) | a loose beach ball mesh (push it onto the loose bodies) |
| `swimRing` | (z, o) | a flat swim ring mesh (push it onto `rings`) |
| `foamCube` | (x, y, zc, ry, o: s) | soft-play vinyl cube, zip and all |
| `foamWedge` | (x, y, zc, ry, o: w, d, h) | soft-play ramp, stepped solids so you walk up it |
| `foamCylinder` | (x, y, zc, ry, o: r, h) | soft-play cylinder on its end |
| `foamArch` | (x, y, zc, ry, o: w, h, d, a) | soft-play arch block with a round opening |
| `pitBall` | (z, r) | `{geometry, fine, material}` for an InstancedMesh of pit balls |
| `laneRope` | (pts, o) | pool lane rope of floats, red ends then blue and white |
| `gardenChair` | (x, y, zc, ry, o: color) | stackable moulded plastic chair |

### structure (`js/props/structure.js`)

| Function | Arguments | Builds |
|---|---|---|
| `pillar` | (x, y, zc, ry, o: num, guard) | car-park concrete pillar with bay number and corner guards |
| `beam` | ([[x1, y1, z1], [x2, , z2]], o: ends, pw, haunch) | cast-in-place downstand beam with haunches |
| `wheelStop` | (x, y, zc, ry, o) | precast wheel stop pinned by two spikes |
| `bayLine` | ([[x1, y1, z1], [x2, , z2]], o: on) | painted 10 cm bay line |
| `arrow` | (x, y, zc, ry, o) | painted direction arrow on concrete |
| `kerb` | (pts, o: drop) | precast kerb run, with an optional dropped crossing |
| `bollard` | (x, y, zc, ry, o) | precast concrete bollard (the steel one is in metalwork) |
| `speedBump` | ([[x1, y1, z1], [x2, , z2]], o) | ribbed rubber-and-plastic speed bump in bolted modules |
| `steps` | (x, y, zc, ry, o: n, r, g, w, color, insert) | concrete flight with fluted nosings and anti-slip inserts, solid per step |
| `skirting` | (pts, o: color) | gloss-painted skirting with a caulk bead along a wall run |
| `column` | (x, y, zc, ry, o) | round stone column with plinth, drums and capital; plinth stands, shaft is a post |
| `pier` | (x, y, zc, ry, o: mat, color) | arch pier with plinth course and moulded impost |
| `stoneBench` | (x, y, zc, ry, o: length, depth, height, mat) | thick honed stone slab on a plinth set back under it |
| `towelRoll` | (x, y, zc, ry, o: length, r) | a rolled terry towel lying along x, its end showing the spiral |

### The great baths (`js/zones/baths.js`)

Built in the place file to the kit convention (own frame, front +z, `put()`): `lifeguardChair(z, x, y, zc, ry)` (stainless tube frames, hardwood treads, slatted seat and back, climbable), `wallClock(z, x, y, zc, ry, r)` (enamelled case, polished bezel, canvas dial in the game's lettering), `plaques(z, texts)` (glazed ceramic plaques: depth marks, NO DIVING, the passage sign). Photos: `#-1377.5,1421.5,2.7,-0.2` (chair), `#-1356.5,1416,-1.5708,0.35` lift 4.5 (clock).

### The sky lido (`js/zones/lido.js`)

Zone `sL`, sky `lido`, x -1400..-1352, z -1400..-1364: four pools (two sheets) stepping down to a submerged weir, the far water past it to the horizon, 14 plaster pillars with tiled feet, a pavilion deck with a raised floor open to the sky (its doorway a door standing free at the back edge, x -1376, z -1399.92, facing south: the hotel hallway's east room door 34.8, a portal; two `mallBench`es on the floor), a causeway, a sunning platform with three `lounger`s, `poolLadder`s, `railing`s down the wading steps, `drain` gutters. Stand in it: `?dev#-1376,-1388,0,0`.

### The floodlit courts (`js/zones/courts.js`)

Zone `cT`, sky `courts` (blue hour: the sun under the west horizon, no sunlight, its afterglow a band; stars), x 1380..1436, z -1440..-1400: two tennis courts and a basketball half court on `courtAcrylic`, 3.6 m `chainLink` fence with a shut double gate north, four 12 m floodlight masts (eight projectors: eight of the nine lamps), nets in `netCord` with headband, strap and winder, an umpire's chair (climbable), a ball hopper, five loose tennis balls and a basketball, a clubhouse with a porch lamp (the ninth lamp), a lit blind, a vending machine, `mallBench`, `bin`, `drain`, a drinking fountain; outside a hedge, grass, a path with small lamps, two tree-line bands and thin clouds (`skyOnly.courts`). Its doorway at x 1423.5, z -1434, facing +z, is the hotel hallway's west room door 24 (a portal, the leaf open). Stand in it: `?dev#1408,-1420,3.1416,0`.

### The sunken lounge (`js/zones/lounge.js`)

Zone `lG`, sky `lounge`, x 1400..1422, z 1400..1418: a carpeted conversation pit three steps down (floor -0.54) with built-in banquettes (`cushion()`: crowned, piped, built in the place file to the kit convention) round three sides, a travertine table, an oculus at x 1411, z -1391 letting one sun shaft in (plus a soft additive volume for it in the air, and a fixture for its bounce), globe pendants, an arc lamp, a table lamp and a floor lamp built in the place file, a hanging hood fireplace, a sideboard with a hi-fi and records, a bar ledge with stools, `palmPlanter`s, `pottedPlant`s, two `stepLight`s and a doorway in the south wall at x 1411, z 1418, facing north into the room: the hotel hallway's west room door 49 (a portal). Stand in it: `?dev#1411,1417.3,0,-0.08`.

Zone `cP`, sky `cenote`, x -2015.75..-1984.25, z 1996.1..2033: the cenote, the lift's stop `C` (`js/zones/cave.js`). A limestone cavern about 35 x 27 m, one dual-contoured rock shell (`caveRock`, triplanar, its bedding, damp and streaks in vertex colours) with two massive columns, boulders, two flowstone drapes and sparse blunt stalactites; an irregular 9.6 m opening 15 m up lets a 62 degree sun onto a lagoon (shared water, pale `sand` bed, 2.2 m deep) and a sand beach. A weathered timber landing (4.4 m), boardwalk (2.6 m) and deck (6 x 5 m) with two trestle benches, a three-strand rope rail on posts over the water, two steps to the beach; `lantern`s on timber posts and on stone corbels each side of the door, set in a dressed `limestone` wall with a lugged surround.

Zone `dA`, sky `oasis`, a square 344 m on a side round the pool's middle (x 0, z -2382.7): the oasis at golden hour, open desert all round. The lift's stop O stands alone in the sand 25 m back from the water (x 0, z -2415.2, facing +z): a brushed-steel casing 2.3 x 2.65 x 0.35 m round a `liftDoor`, a back panel of two sheets, sand drifted at its foot. A kidney pool (24 x 15 m, sand floor shelving to 1.6 m) in a shallow dip, eleven `datePalms` (garden.js, instanced) in three groups round it, reeds and tufts (`spring`). The sand is one height function (`ground()`, a flat and 48 m library tiles to 226 m, a vertex every 0.5 m where you can stand); past it the rolling sand and the far dune ranges to the horizon are one skyOnly mesh lit in `sky.js` `dunes()`. No wall: 150 m from the pool's middle the zone's `wrap` (`player.js`) fades to haze and brings you back in 135 m out on the far side.

Zone `sR`, sky `arcade`, a square 344 m on a side round the nave's middle (x 2400, z -587.6): the arcade, the west lift's stop `A` (`js/zones/dunearcade.js`), open-roofed, alone in the dunes at sunset. The lift wall's face at z -600 with the door on its axis in a round-arched portal block; four cross arches 4.6 m apart and a narrower plain end arch, their piers in `rammedEarth`, lower side arches between them; every wall's top level (the cross walls and the lift wall at 10.3 m, the side walls at 8.6 m); paving and coping in `honed` (three tones), a 17 m pool (x 2398..2402, z -596..-579, floor -1.4) in `poolMosaic` with four steps down at the near end. On each pier's inner face a `rockLamp`, at its foot a `groundUplight`; `boulder`s along the left walk and at the far end, three of them hollow planters with `dryTuft`s; a `stoneBench` by the lift wall. The sand is one height function (`ground()`, a flat and 48 m library tiles to 226 m, a vertex every 0.5 m to 172 m), the far dunes one skyOnly mesh lit in `sky.js` `dunes()`; as the oasis, 150 m from the middle the zone's `wrap` fades to haze and brings you back in 135 m out on the far side.
