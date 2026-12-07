# Process

How the art director takes a scene from an idea to finished. Technical rules (who builds, how to test, how to commit) are in `AGENTS.md`; this is the art side.

## 1. Vision before delegation

Before any builder starts, write the scene's file in [scenes/](scenes/):

- **The idea** in two or three sentences: what the place is and the one picture it exists for.
- **The reference read closely**: proportions, where the light comes from and what it strikes, materials, objects, where the eye stands. Describe conditions, not colours to match.
- **The plan**: sizes, the first sight on arrival, what is on the axis, how the player moves through it, what is seen through each opening.
- **The light**: each source, its fitting's shape, what it should light, what stays dark.
- **The objects**, few and each believable at arm's length.
- **What is the art director's own decision** where the reference is silent.

The builder's brief is written from that file.

## 2. Build, then render

Proportions are set by measuring the reference's drawing (each element's place as a fraction of the frame, against the vanishing point) and refitting it for the game's eye and lens, never by adjectives ("taller", "more open"): adjectives swung the sunset arcade's form four passes running.
The clay first sight is then overlaid on the reference at 50% and with the measured lines drawn on both, and the form is iterated until rings, openings and horizon coincide within a few percent of the frame.

The builder builds and photographs. The standard set of views for a scene:

- the arrival picture (the first sight) and the key picture (the reference's own angle);
- from the far end back; along each side; up at the ceiling or sky; from in the water where there is water;
- arm's-length close-ups of each kind of surface and each object;
- the views saved in a `views.json` so every later round retakes the same pictures.

## 3. Critique from pictures only

The art director opens the pictures beside the reference and judges them. Never from code, a diff or the builder's own account.

- First a blind critic for any major scene or look change: an art-review subagent given only the look bar, the reference and the pictures. It lists defects without knowing what was hard to build.
- Then the art director's own reading against [vision.md](vision.md), [lighting.md](lighting.md), [water.md](water.md) and [scene-standards.md](scene-standards.md).
- Every defect is written as: what is seen, in which picture, what it should be instead, and the physical cause to change (the shape, the source, the material), never "make it more orange".

## 4. Corrections

Defects go back to a builder as a numbered list, most damaging first, with what must be kept. If a defect's cause is in a shared system (lighting, water, materials, anti-aliasing), it is fixed there for every scene, as its own job, not worked round in the scene.

## 5. Iterate until it is good

Render, inspect, critique, refine, as many rounds as it takes. A scene is finished when the art director would show its key picture beside the reference without excuses, and it holds up from every place the player can stand. Passing tests is necessary and proves nothing about beauty.

## 6. Record

After each round: update the scene's file (state, open defects, a one-line dated log entry) and add to [lessons.md](lessons.md) whatever would change how the next scene is directed.
