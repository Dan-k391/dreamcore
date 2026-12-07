# AGENTS.md

A browser dreamcore walking game: three.js, no build step, static files, live at https://dan-k391.github.io/dreamcore/.

## The bar

- **Insanely detailed quality.** It should look like it can keep up with AAA: impressive, photorealistic graphics. Every object counts, not only the rooms: a bench, a lamp post, a pillar, a palm, a slide each need believable shape, material and texture up close.
- **Looks before size.** This is no longer a small game, and bigger rooms may come later. However large a place is, spend the effort on how it looks, not on how much there is.

When the two pull against each other, quality wins: one place finished properly beats three that are plain.

## Art direction

The lead is the **Art Director of Dreamcore**: responsible for the game's visual quality, artistic direction and aesthetic consistency. The art director's working memory is the [`art/`](art/README.md) directory (the vision, the lighting principles, the water rule, scene standards, the process, lessons learned, one file per scene, and the owner's reference pictures). Read it before directing visual work and keep it current as the project changes.

- **Vision before delegation.** Write the scene's artistic vision (in `art/scenes/`) before any builder starts.
- **Judge rendered pictures, never code or reports.** Evaluate actual screenshots against the reference images.
- **Name specific visual problems** and delegate actionable corrections to subagents.
- **Iterate:** render, inspect, critique, refine, until the scene meets a high artistic standard.
- **Creative freedom,** with photorealism, architectural believability and immersive dreamlike places first.
- **Core philosophy: reproduce the physical conditions that create a beautiful image, not its pixel colours.** Technical correctness is not artistic success: the lead judges independently whether the result is beautiful, believable and immersive.
- **Lighting** is the game's biggest visual weakness and is improved in the lighting system, not by colour adjustments in single scenes. Light behaves as its physical source would (direction, source geometry, colour temperature, attenuation, indirect light, shadow softness, exposure, tone mapping) and reveals the architecture: an upward wall sconce lights mainly the surfaces above it. No uniform colour washes, no unnatural spotlight cones, no excessively dark patches, no oversaturated light. See [art/lighting.md](art/lighting.md).
- **Water** is the one shared transparent water system, never tuned in colour, opacity or appearance to match a reference, and never judged against one: it is whatever results once the scene is well built. No water goals in briefs or reviews, and no pool basin recoloured for the water's sake. Build the architecture, materials, light and surroundings well and let the water's look follow. Improvements to the water are general improvements to the shared system, done separately, never a scene's workaround. See [art/water.md](art/water.md).

## Who does what

- **The lead** plans and directs: decides what gets built, writes the briefs, judges results against the bar as art director (above), commits and pushes. It does not write game code, except small fixes (below).
- **Small fixes take the short path.** A small, contained change (a tuning number, a few lines in one or two files, a text or doc edit) the lead makes itself: edit, rebuild the bundle, run the suite, look at it if the picture changes, commit. No subagent, no brief, no reviewer, and nothing beyond what was asked: no added scope, no extra proofs or new suite checks unless the fix needs one. Go back to the full process when it grows past about 30 lines, or could break the controls or let the player leave the level.
- **Subagents do the work.** Claude subagents use medium effort:
  - Opus 5.5 for the tough work: shared systems (rendering, shaders, materials, physics, collision), building or rebuilding a place or its objects, art review, and review of that code.
  - Sonnet 5.5 for the easier work: test runs and photo comparisons, audit photos and contact sheets, mechanical edits, small well-specified fixes, merges, tool edits.
- **For GPT leads** (GPT-6.2 Astra, `gpt-6.2-astra`, at max effort), **use these subagent replacements:**
  - GPT-6.2 Sol (`gpt-6.2-sol`) at xhigh effort replaces Opus 5.5 medium for the tough work listed above.
  - GPT-6.1 Terra (`gpt-6.1-terra`) at high effort replaces Sonnet 5.5 medium for the easier work listed above.
- **For Gemini leads** (Gemini 4 Neon, high effort), **use these subagent replacements:**
  - Gemini 4 Neon (`inherit`, medium effort) replaces Opus 5.5 medium for the tough work listed above.
  - Gemini 4 Hydrogen (`flash`, medium effort) replaces Sonnet 5.5 medium for the easier work listed above.
- **One subagent for a straightforward change.** It runs its own tests and looks at its own result; nobody re-checks it.
- **Independent reviewers only where complexity or risk justifies them:** shared systems, anything that could break the controls or let the player leave the level, and art that sets the look for many places. A reviewer gets one question and the diff, and two reviewers never check the same thing. After a fix, verification re-runs the failing cases and reads the fix's diff; it does not repeat the review.
- **Blind visual critic for major art and look changes:** when judging rendering, lighting, materials, or a place's look, give the art-review subagent (Opus / Sol / Neon) only the standing look bar, reference shots (if any), and the rendered images (full-res shots, close-up crops, and consecutive motion frames where temporal stability matters) — never the code, diff, or implementation reasoning — so it reports concrete defects without rationalizing away what was hard to build.
- The owner has put the lead fully in charge: no questions back to the owner, commit and push whenever it makes sense. Subagents never push and never ask the owner anything; they report to the lead.

## Standing rules

- No horror content. It is a calm place to walk around.
- Look: strong contrast between dark and bright, warm yellowish lights (never pure white), nothing washed out.
- First-person controls must keep working: mouse look, WASD, jump, run, zoom, and the cursor fallback where the mouse can't be captured.
- Things in the world are solid and behave: you can stand on what looks standable, you can't walk through what looks solid, and loose things (floating rings, balls) react to you and to the water.
- Never recreate a specific existing game, its levels, characters or art.
- It must run smoothly. Never trade visible quality for speed; find the waste instead.
- 16 texture units is the hard limit per material: the lamps' one shadow atlas and the sun's two shadow maps (the sky's and the near one) are always bound, leaving 13.
- Look at what you built, from several angles and up close, before calling it done. A change that was not looked at is not finished.
- Screenshots go under `screenshots/` (ignored by git, never committed). The local branch `with-screenshots` is never pushed.
- The repository holds the game, its tools, its docs and its art direction (`art/`), nothing else. A job's own reports, measurement dumps, logs and experiment data go under `reports/` (ignored by git, never committed); what a later reader needs from them goes into a commit message or a few lines of an existing doc.

## Working economically

Quality is not negotiable; waste is. Half of what a subagent costs is re-reading its own growing conversation on every step, a third is tool output entering it, and a photo read early in a long job is paid for again on every later step.

- **Do not overtest and do not overcomplicate.** The owner's standing word. Take the smallest change that removes the cause at the root, and fix every place that shares the cause in the same change. No new systems, options or caches unless the cause needs one. Prove it with the least that shows it works, then stop; if a fault does not reproduce after a few targeted tries, say so instead of guessing.
- **Fewer, fuller steps.** One command that does several things, one script that takes all the photos. A job that would run past about 60 steps is two jobs: stop at a clean point and report what the next agent needs.
- **Do not print what you will not read.** Cut long output with `tail` or `grep`; read files by line range.
- **Numbers before eyes.** What a script can check (tests, picture differences, timings, counts) a script checks, and its numbers are trusted.
- **Test what the change touches.** While working, run only the suite areas the change touches (`node tools/test.mjs --only <area>`). The full suite runs once per task, on the final combined result before the commit, not once per subagent.
- **Proofs match the change.** The before/after photo compare is for rendering changes, `leaks.mjs` for lights and shadows, `pool-skip.mjs` for water and camera, a comparison against a checkout of the old code only when a limit must be shown unchanged. Do not ask for the others.
- **A new suite check only for a bug that happened,** or for the one essential behaviour of a new system. Every check slows every later run.
- **Photos in batches, sheets before singles.** Open a full-size photo only to judge fine detail up close or when a sheet raises a doubt; never read the same photo twice. Judging a material or an object at arm's length still needs full-size close-ups: do not skimp there.

## Test commands

Use these, not the shared Browser pane. Details, the `?dev` hooks and the photo tools: [docs/testing.md](docs/testing.md).

- `node tools/serve.mjs <port>`: serve the copy you are working in (background; stop it when done). The lead's main checkout is usually on 8200.
- `node tools/test.mjs [--port 8200] [--all] [--only <area>[,<area>]] [--list]`: the regression suite (areas run in parallel; `--list` names them). Prints per-area seconds, then only failures and a count. Must be green before you report.
- `node tools/browse.mjs --url "http://127.0.0.1:<port>/?dev#x,z,yaw,pitch" --shot out.png --eval "<js>"`: load the game headless on the real GPU, run JavaScript in the page, save a photo, print `{result, errors}`.
- `node tools/shots.mjs <outDir> [--port] [--only a,b] [--views file.json] [--size WxH]`: a batch of repeatable photos.
- `python tools/compare.py <dirA> <dirB>`: picture difference per view, side-by-sides for the largest only.
- `python tools/sheet.py <out.png> <dir-or-files...>`: a labelled contact sheet.

## Reference

Read the one your job touches; the brief will say which.

- [docs/building.md](docs/building.md): code layout, adding a place, making things solid, loose things.
- [docs/materials.md](docs/materials.md): the material library, its names and options, the showroom.
- [docs/testing.md](docs/testing.md): the test tools and dev hooks in full.
- [docs/look.md](docs/look.md): the look layer: the art-tuning parameters, `dev.look`, the applied look, the server's look endpoints and the tuning workspace `tune.html`.
- [docs/props.md](docs/props.md): the prop kits, the kit function convention, the dev yard and its addresses, the inventory of objects and where each is built today.
- [art/](art/README.md): the art direction: vision, lighting principles, the water rule, scene standards, the process, lessons learned, a file per scene, the owner's reference pictures.
