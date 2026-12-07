# Testing reference

All tools are dependency-free (Node 22; the two image tools use Python 3 with Pillow). Subagents use these, not the shared Browser pane.

## Serving

`node tools/serve.mjs <port>` serves the folder it is run from on 127.0.0.1 only, with no caching. Run it in the background from the root of the copy you are working in, on the port your brief gives you, and stop it when you are done. It also saves looks (`/looks/...`, docs/look.md).

## The page

- `?dev` in the address turns on the test hooks (`window.dev`, in `js/dev.js`). Without it none of them exist. Plain `?dev` also loads the two test-only areas far away at x below -500 (the material showroom and the prop yard); they are drawn in every view, which adds about a million triangles and several hundred draw calls and bakes every material set (texMem 420 MB against 322 MB). `?dev&bare` loads the same hooks without them: it is what the real game costs. Which tool uses which: `perf.mjs` and `test.mjs` use `?dev&bare` (`perf.mjs --full` the plain load; `test.mjs` keeps its cost-and-tour check on plain `?dev`, which needs the showroom shaders); `shots.mjs` uses `?dev&bare` unless a view of the run has x below -500, then plain `?dev` (`FULL=1` forces it); `browse.mjs` loads whatever address you give it.
- `#x,z,yaw,pitch` starts the player there. In the game, G shows a readout of where the player stands and looks in that same form (top left) and copies it; while zoomed a fifth number is the field of view. Ask for it with any report of a fault seen at one spot.

The optional prism-room reference study loads with `?scene=prism#2395.6335,2405.9226,-0.70081,-0.04917` (add `&dev&bare` before the hash for test hooks). It uses existing glazed pool tiles, native sunlight through solid glass, 1.08 m deep water and a west-side exit ladder in an enclosed room at x/z 2400; without `scene=prism` the room is not loaded. The same address suffix works with the standalone `dreamcore.html` bundle. Its matched reference camera was composed at 1824×1372; wider windows show more of the room.

### `window.dev`

- `dev.ready`: level built, baked and one frame drawn.
- `dev.hold = true` stops the normal loop, so only `dev.step(n, dt = 1/60)` moves time. Deterministic.
- `dev.state()` returns `{x, y, z, zone, sky, air}` (y = feet height).
- `dev.key(code, down)` presses a key by `KeyboardEvent.code`.
- `dev.go(x, z, yaw, keys = [], secs = 0, pitch = 0)`: teleport, settle, hold the keys for `secs`, release, return `state()`.
- `dev.reset(x, z, yaw = 0, pitch = 0)`: put everything a walk leaves behind back to a fresh load's start at (x, z): keys, `lift`, fov, shader clock, sky, shared lamps and shadows, waves, loose bodies and rings, eye adaptation. A `eval` that changes some other state of its own must put it back itself.
- `dev.view(x, y, z, yaw, pitch)`: one picture from elsewhere without moving the player; it starts the AO afresh (js/ao.js carries AO over frames: `camera.userData.cut = true` drops its history, which a test comparing two short runs of the same view must do before each).
- `dev.lift`: metres added to the eye height (default 0; exists only with `?dev`).
- `dev.bodies()` lists the loose bodies and rings.
- `dev.settings`: `{ load, s, levels }` from `js/settings.js` (the pause panel: volume, mute, quality Low / Medium / High, resolution (native or 720 to 2160 lines), fps readout; saved in localStorage `dreamcore.settings`; quality levels are `setQuality` in `js/post.js`). Under `?dev` the fps readout and the P / F keys stay off unless `dev.fps = true` (then `dev.settings.load()`).
- `dev.taa`: temporal supersampling (`js/taa.js`). On in the game, off under `?dev` so the tools' pictures stay as they were; `dev.taa = true` turns it on. Each frame the camera's projection is shifted by a sub-pixel step of a 16-long Halton (2, 3) sequence (the whole frame: scene, AO normals and depth, water and portal pictures, sky) and a pass after atmos (before bloom and film) blends it into a history reprojected by depth. The step comes from the frames drawn since the last reset (`dev.reset`, a teleport, a resize, as `js/ao.js` drops its own), so `dev.hold` + `dev.step(n)` gives the same picture every time; it settles in about 30 frames held still. While it runs the library materials' texture lookups take a mip bias of -1 (`uLod`, `js/mat.js` lBias); other materials keep theirs.
- Also `camera`, `scene`, `renderer`, `zones`, `cost()`, `info()`, `lib` (the texture bake's cost), `texMem()` (material texture memory).

## `tools/browse.mjs`

`node tools/browse.mjs --url "http://127.0.0.1:<port>/?dev#x,z,yaw,pitch" [--eval "<js>" | --eval-file f.js] [--shot out.png] [--size 1280x720] [--wait ms] [--settle ms] [--no-ready]`

Loads the page in a private headless browser on the real GPU, waits for `dev.ready`, evaluates the expression (it may use `await`), saves a screenshot and prints `{result, errors, ready, ms, requests}` (requests: every URL the page asked for, `data:` and `blob:` left out). Exits non-zero on any page error, console error or failed assert. Each run starts and closes its own browser, so runs can overlap. `--wait` bounds readiness and the expression separately (default 90 seconds); `--no-ready` waits for document load instead of dev readiness for pages without `dev.ready`, while `--settle` controls the fallback delay.

## `tools/bundle.mjs`

`node tools/bundle.mjs [out]` writes `dreamcore.html` (or `out`): `index.html` and every module reachable from `js/main.js` (the vendored three.js and the dev-only showroom and yard included), each embedded as a string and loaded through a Blob URL behind a generated import map, with every import specifier rewritten to `dreamcore/<path>`. It opens from `file://` with no request but itself; `?dev`, `?dev&bare` and `#x,z,yaw,pitch` work there as served. `test.mjs` checks it is current, has no URL outside comments (bar the XHTML namespace three passes to `createElementNS`) and none to a CDN, and loads from `file://` with no errors or other requests. `browse.mjs` lists the page's requests (`requests`) for this.

## `tools/test.mjs`

`node tools/test.mjs [--port 8200] [--all] [--only area[,area]] [--list] [--jobs 5]`

The regression suite: the page loads with and without `?dev` with no console errors or failed asserts; walks between places land where they should; solids, the ball pit, rings and loose balls behave; physics stays within its cost. Prints one line per area (seconds, passed / failed), then only the failed checks and a final `N passed, M failed (total seconds)`; `--all` prints every line. Run the areas your change touches while working (`--only move,solid`), the whole suite once on the final result; it must be green. `--list` prints the areas with their check counts; an unknown area is an error (exit 2).

Each check belongs to one area. Run `node tools/test.mjs --list` for the current counts.

- `perf` measures library bake, ready, first sign, openings and the two physics budgets. It runs first with the GPU to itself.
- `seen` uses `tools/pvs.mjs --check` to check what each zone sees against `js/seen.js`.
- `move` covers the walks between places, solid ends of walks, jumping, hopping, portals (`tools/portals.mjs --only 0,1`; `12,13` walk and hop: the hotel–field doorway; `14-17,20-27` walk: the court door and the other far-off doorways), through each far-off doorway both ways (sky and mood as a fresh load), the flume run, noclip, every ladder.
- `load` covers page loads without errors, draw calls at the lookout, no late shader compile, frame ceilings, `dreamcore.html`, no other host, production.
- `water` covers pool pictures against direct renders, shared pictures, optics, the mall floor's reflection, skipped pool pictures, sky visibility restored after plan and live captures, and reflected exterior light blocked by the prism room's opaque wall while remaining visible through its window.
- `solid` checks collisions with the benches, door leaf, shelter, arch and flume deck. It also checks for coplanar faces and popping at openings.
- `light` checks that each shadow map contains every caster and that the loose-object cache matches a full redraw.
- `look` covers zone culling, mood at openings, no grey wash through a far-off doorway, settings panel, stationary grass viewport, the look layer (a look set and cleared gives the same frame back).
- `loose` covers balls, rings and the pit.
- `sound` covers music.

The scheduler runs each area in a child process with its own browsers. After `perf`, up to five areas share the GPU. Set `--jobs` or `JOBS` to a positive integer to change the limit. The default browser timeout is 90 seconds per concurrent area. Explicit tool timeouts take precedence. The performance checks keep their own budgets. The summary includes the elapsed time per area and for the whole run. A check that depends on state another leaves (the pit's balls, the rings) stays in the same area, in order. Inside an area the checks run as before. A new behaviour worth keeping gets a small check here. The stationary grass viewport check (`tools/grass-viewport.js`) widens the window without moving or advancing time and compares its rendered pixels with a freshly rebuilt view; it catches projection changes missing from the patch cache.

## `tools/shots.mjs`

`node tools/shots.mjs <outDir> [--port 8200] [--only name,name] [--views file.json] [--size WxH] [--fresh] [--taa]`

One repeatable photo per viewpoint. It freezes time, resets the shader clock and runs 90 frames, so the same code differs run to run by well under 1/255 on average.

- The default run uses one browser and one page load for every entry in `tools/views.json`. Each view starts with `dev.reset(x, z, yaw, pitch)`, so a photo does not depend on the views before it (checked: single load vs `--fresh` max 0.36 / mean 0.14, two single runs and a reversed order max 0.4).
- `--fresh`: a new browser and page load per view (three at a time), the old behaviour, the reference and the fallback.

- Default list: `tools/views.json`, `[{name, hash}]`.
- `--views file.json`: your own list, same shape, plus an optional `eval` string per view: JavaScript run after the view is set up and before the photo (hold a key, change the fov).
- `lift` per view: metres added to the eye height for the photo (e.g. `1` from above, `-1.2` near the floor). Sets `dev.lift`; do not set the camera by hand, it is re-derived from the player every step.
- `--size WxH`: default 1280x720. Use a smaller size when the question is layout, not texture.
- `--taa`: temporal supersampling on (`dev.taa`); the 90 held frames before each photo let it settle. `thin.mjs --taa` and `crawl.mjs --taa` draw their 1x pictures with it, their 2x truth without.

## `tools/compare.py`

`python tools/compare.py <dirA> <dirB> [--top 5] [--out <dir>]`

For every PNG name in both folders: mean absolute difference per channel (0-255) and the percent of pixels differing by more than 24, largest first, then a summary line. Writes a side-by-side (A | B | difference x8) for the top N only, into `--out` (default `<dirB>/_compare`). It reports; it does not judge. Run-to-run noise is about 0.1-0.4.

## `tools/sheet.py`

`python tools/sheet.py <out.png> <dir-or-files...> [--cols 4] [--width 2560] [--match <substring>]`

A contact sheet: the images in a grid, each labelled with its file name.

## Other

- The load's phases are `performance.mark('load: ...')` marks (`performance.getEntriesByType('mark')`); the library bake runs while the scene's programs compile, so its marks fall inside that phase. Two `performance.measure`s guard known stalls, checked by `test.mjs`: `load: first sign` (the signs' font, drawn first by `index.html`) and `load: openings` (the opening search in `lights.js`).
- `node tools/sound.mjs [--port 8200] [--out screenshots/audio] [--only steps,doors,places,walks,space,live,sheet] [--ids zoneId,...]`: the effects (docs/building.md, Sound) rendered offline with `dev.sound.render({ secs, path: [[t, x, z, yaw], ...], at: [[t, eng => ...]], music })` and written as WAVs to listen to: every footstep surface (8 walking, 8 running), the doors and splashes, 20 s of each place standing at its probe, three 20 s walks through doorways (also with the music); prints per surface the spectral centroid, energy above 2 and 7 kHz, decay time, how different two takes are, the first and last samples, peak and largest sample step; per place the effects' and the music's RMS and their difference, the largest step of the 400 ms loudness every 100 ms (chance one-shots off), peak nodes and engine ms per tick; per walk the same step and where; a splash left/right/front/behind (left-right channel balance, energy above 2 kHz); the live sound standing in the pool hall (nodes, voices, main-thread ms per frame); `spectrograms.png`, one walking and one running step per surface and the doors. About four minutes. `dev.sound.start()` starts the live sound without the click; `dev.sound.play('door.wood.open', x, y, z)` then plays any named sound there.
- `node tools/crawl.mjs [--port 8200] [--only name,name] [--strip dir --strip-views a,b]`: texture shimmer and crawl. Walks 60 frames forward in eight views with fine regular surfaces (gallery pool, hotel hallway, pool hall, baths, backrooms, car park, laundromat, mall), grain off, once at the window size and once at twice it. Over each view's far band it prints `alias` (8 px block means against the 2x2 supersampled walk), `alias crawl` (that error's frame-to-frame second difference: the shimmer, with the motion taken out), plain `flicker` and `crawl far`, and `sharp far` (fine-detail energy of a still frame, so calm is not bought with blur). Deterministic run to run. About 2 minutes.
- `node tools/thin.mjs <outDir> [--port 8200] [--views a.json,b.json] [--only name,name] [--jobs 2] [--reuse]`: thin lit lines drawn too bright or dashed (a sub-pixel sliver hit by some MSAA samples and missed by others, then lifted by the display curve). Photographs each view (shots.mjs, grain off) at the window size and at twice it; the 2x picture box-averaged is the truth. Scores 1-2 px ridges that stand brighter than the truth's, grouped into line-shaped spots (dash gaps bridged); writes `thin.json` and an actual-above-truth crop per worst spot. Calibration: the reported bench 30, the skirting with its old bead 68 (fixed: 8), a plain yard wall 0. All 210 standard and yard views: about 4 minutes.
- `node tools/perf.mjs [--port 8200]`: for every view in `tools/views.json` at the default size, median frame time (ms), draw calls, triangles, programs, textures, load time to `dev.ready` (ms) and zone/sky; ends with the median load over all pages.
- `node tools/profile.mjs [--port 8200] [--only name,name] [--size 1280x720[,2560x1440]] [--frames 30] [--waste] [--pre "<js>"] [--load n] [--json f]`: GPU ms (timer queries), draw calls, triangles and CPU ms of every pass of a frame (scene, shadow redraws, pool mirror and underwater pictures, AO normals (`ao.normals`) / half-size GTAO (`ao.gtao`) / the temporal blend (`ao.temporal`, js/ao.js), atmos, bloom, film), nested work split out exactly; default views the six heaviest and three typical, one page load per size (about 15 s). `--waste`: triangles out of the frustum and in meshes with no pixel, grid-chunk counts, overdraw, pool share of the screen, lamps per pixel, the scene pass alone / after a depth pre-pass / flat. `--pre`: an A/B experiment run once in the page first. `--load n`: n fresh loads' phase marks.
- `node tools/pool-skip.mjs [--port 8200] [--only id,id] [--halls] [--size 640x360]`: pool pictures skipped or cut (`water.js`) never show: along the walk list near every pool, each game frame against the same frame drawn with `waterViews.cull` off, pixel for pixel (docs/building.md, Pool pictures). The deep picture is poisoned too. Since the temporal AO (js/ao.js) a frame drawn twice is not identical, so it reports differences on the old code as well (checked at 36f2c91): until that is handled, compare its numbers against a checkout of the old code.
- `node tools/corners.mjs <outDir> [--port 8200] [--size 400x250] [--flag-only]`: every inside corner of every room (found from the solids), photographed twice (wall-floor and wall-ceiling joins), and the photos with a thin bright line at the joint listed (`tools/corners.py`, `--show` marks them in red). Light leaking through a joint shows here. Known, real lines: the glasshouse's window bars, the laundromat's ceiling grid, the mall's clothes rail.
- The seam tools classify `InstancedBufferGeometry` with `InstancedMesh`, outside their CPU-face scan and opaque-material override. Shader-positioned instance templates are not world-space faces: scanning the three grass templates at the origin produces six fictitious overlaps. This does not change the 1 mm coplanarity tolerance or ordinary mesh coverage; instance placement/coverage still needs its own rendered checks.
- `node tools/lightlab.mjs [--port 8200] [--out screenshots/lightlab] [--only bowlSconce,troffer] [--json f]`: the light lab (`js/zones/lightlab.js`, loaded only with `?dev&lab`; `?dev&bare&lab` for it alone, at x -900 .. -812, z -900): every lamp fitting of the kits (and the hotel's pendant and downlight, the sunset arcade's pier line) alone in a closed 6 x 6 m cell of matte neutral grey, 3.5 m high (7 m for the arcade line and the post lamps), under a sky with no sun. From linear HDR renders with the cell's ambient off it prints per fitting: wall above : below the source (ceiling : floor for a hung or standing one), reach to a tenth along the wall and across the floor, the floor's falloff slope against a bare point's, the sharpest edge (cm, 80 to 20 %), the lit colour (K, saturation), clipped and near-black share of the photo, and how much the zone's ambient adds. Writes square-on, oblique and with-ambient photos and a contact sheet. About 15 s. art/lighting.md reads its numbers.
- `node tools/leaks.mjs [--port 8200] [--every n] [--only id,id] [--fast]` checks for light through walls. The walk compares four HDR views at each sampled point with all lamps and both active sun maps drawn afresh. It restores the original texels and checks individual lights where a view leaks. `--fast` compares shadow texels from every selected zone. `tools/shadow-diagnostic.js` reads each lamp block's hardware depth through one reusable scratch target. It compares the sun maps' packed depth in strips. The cache-equivalence test uses the same readback. Empty selections and page errors fail the run.
- `node tools/transitions.mjs [--port 8200] [--only id,id] [--top 10] [--strips 3] [--out screenshots/transitions] [--json f]`: every opening both ways (about a minute): how the picture changes because you crossed (largest 1/60 s step, before-vs-settled total, settle time, standing still with time held), the share of that from sky / look / lamps; walking through each opening at 2.85 m/s from up to 3 m before to 3 m past (`step`: the largest frame-to-frame change of what you see, motion included, with the walk's median for motion alone; `mood`: the same seen from the edge with each frame's state, motion left out; `wash`, passage mouths only: how far any frame is brighter than both settled ends there; `--curve` adds the per-frame mean to the json), and the crossing's frame cost (lamp and sun shadow maps, sky swap, first draws); frame strips of the worst for `sheet.py`.
- `node tools/browse.mjs --url "http://127.0.0.1:<port>/?dev&bare#3.8,50,0,0" --eval-file tools/shadowcost.js`: shadow-map redraws and their triangles over a run through the hotel and the backrooms.
- Screenshots go under `screenshots/` (ignored by git). The lead's stage photos and the audit photos live there too.
