# Water

**One shared water system. Never tuned to a picture.**

- Every pool uses the game's shared transparent water (`js/water.js`): the same refraction, reflection, absorption and scatter everywhere.
- Do not set a pool's colour, opacity, scatter, absorption or reflection strength to match a reference. No per-scene water parameters for looks.
- **The water is never a target and never judged.** The owner (2026-12-08): "you dont check if water color matches, water is whatever it is after the scene is well designed and tuned. so you focus on lighting, texture, exterior and the vibe, the water just simply leave it as is." No brief sets a goal for how the water looks, no measurement table has a water row, no review or blind critic judges the water's colour, brightness or reflection against a reference, and nothing in a scene is changed for the sake of how the water looks.
- A pool's basin is architecture: pick the finish that looks good as a material in that room, and leave it. Never choose or change it for what it does to the water (the owner: "you also changed the color of the pool bottom which is not needed, just use wherever you think looks good"). Underwater lamps are fittings like any other: a believable number, size and strength, not tuned against a reference's water.
- If water looks wrong in a well-built scene, that is a fault of the shared system. Fix it there, as a general improvement on its own, measured across every pool. Never work round it in one scene.

## The shared system today

- `main` has still water: a mirror unless something disturbs it.
- The branch `feat/photoreal-water` holds a general upgrade that is not on `main`: permanent multiscale ripples, a traced caustic net at rest, depth-dependent absorption. It predates the lift, the two lift floors and the temporal anti-aliasing, and must be brought up to `main` before it can land.

## How the shared water reflects

- Still water is a mirror weighted by the exact Fresnel of water (n 1.333): 2% looking straight down, 9% at 65 degrees from vertical, 35% at 80, 61% at 85. The rest is what comes up through the water: the basin as lit, dimmed by absorption (red first), plus a little light scattered back by the water itself.
- The mirror is the room drawn from the mirrored eye, in linear HDR before exposure and the display curve (which then apply to the water as to everything else): the sky with its sun, glow and clouds, emissive surfaces, everything at any distance. Left out: other pools, and fixtures' faint far light (`uFixK` 4). It is as sharp as the screen (a texel a screen pixel). `dev.mirrorCheck(x, z, yaw, pitch, lift)` measures it by angle against the truly mirrored render.
- The scattered light is lit: the water scatters back a share of the light the basin receives (backscatter .003-.005 per metre, red to blue), so a dark basin under a dim sky stays a dark mirror, and a sunlit or lamplit one gets a pale body. The water has no glow or colour of its own to set; a pool's eighth entry (its old scatter colour) is no longer read.
- What dulls a reflection is the scene, not the water: a dim thing mirrored, a steep view (near the feet), ripples, or a bright basin showing through.
- Fixed in December 2026: the mirror was a 1280 square (half the screen's sharpness at 1080p: arches soft), and every pool added a fixed, unlit scatter colour (up to .17) whatever its light, a grey-teal veil several times brighter than the reflection in the sunset arcade (at 60 degrees: .065 of a .075 water, reflection .01).

## Known scene-specific water settings to remove

These were added before this rule and are to be taken out when each scene is next revised:

- The sunset arcade: its pool's shimmer was made calmer to match the reference (its bluer scatter colour is no longer read).
- The cathedral pool: check for any per-pool water setting beyond the basin's finish and the underwater lamps.
