# Water

**One shared water system. Never tuned to a picture.**

- Every pool uses the game's shared transparent water (`js/water.js`): the same refraction, reflection, absorption and scatter everywhere.
- Do not set a pool's colour, opacity, scatter, absorption or reflection strength to match a reference. No per-scene water parameters for looks.
- Build what surrounds the water well: the architecture it mirrors, the basin's real finish and depth, the light that falls on it and in it, the sky over it. The water's appearance must come out of those conditions. A deep still pool under a low orange sky mirrors orange because the sky is orange.
- A basin's finish is architecture, not a water setting: choose it as a builder would (stone, plaster, tile), for the place, not to dye the water.
- If water looks wrong in a well-built scene, that is a fault of the shared system. Fix it there, as a general improvement on its own, measured across every pool. Never work round it in one scene.

## The shared system today

- `main` has still water: a mirror unless something disturbs it.
- The branch `feat/photoreal-water` holds a general upgrade that is not on `main`: permanent multiscale ripples, a traced caustic net at rest, depth-dependent absorption. It was judged against [references/sunlit-water-1.jpg](references/sunlit-water-1.jpg) and [sunlit-water-2.jpg](references/sunlit-water-2.jpg). It predates the lift, the two lift floors and the temporal anti-aliasing, and must be brought up to `main` before it can land.

## Known scene-specific water settings to remove

These were added before this rule and are to be taken out when each scene is next revised:

- The sunset arcade: its pool's scatter was made bluer and its shimmer calmer to match the reference.
- The cathedral pool: check for any per-pool water setting beyond the basin's finish and the underwater lamps.
