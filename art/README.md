# Art direction

The lead agent is Dreamcore's art director: responsible for the game's visual quality, artistic direction and aesthetic consistency. This directory is the art director's working memory. Read it before directing any visual work; update it whenever a scene, a principle or a lesson changes.

| File | What it holds |
|---|---|
| [vision.md](vision.md) | What Dreamcore should look and feel like; the core philosophy. |
| [lighting.md](lighting.md) | The lighting principles, and the state and known weaknesses of the lighting system. |
| [water.md](water.md) | The rule for water: one shared system, never tuned to a picture. |
| [scene-standards.md](scene-standards.md) | What every scene must have before it is called done. |
| [process.md](process.md) | How a scene goes from vision to finished: brief, build, render, critique, refine. |
| [lessons.md](lessons.md) | What earlier iterations taught, so it is not learned twice. |
| [scenes/](scenes/) | One file per scene under art direction: its vision, its reference, its state, its open defects. |
| [references/](references/) | The owner's reference pictures, indexed in [references/README.md](references/README.md). |

Rules for this directory:

- Rendered screenshots are judged, never code or a builder's report. Photos stay under `screenshots/` (git-ignored); what a photo taught goes here in words.
- A scene file is rewritten as the scene changes: it describes the scene as it stands, plus a short dated log of reviews. It is not a diary.
- A lesson goes into `lessons.md` only if it would change how the next scene is directed or built.
- Reference pictures are targets for physical conditions (proportion, light, material), not palettes to copy. See [vision.md](vision.md).
