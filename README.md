# dreamcore

A calm first-person walk through empty, dreamlike places: tiled pools, a hotel corridor whose doors open onto other places, a mall after hours, a metro platform after the last train, a glasshouse at dusk, a pool court open to the sky, and two lifts: one goes down to a sunlit cenote and up to an oasis among the dunes, the other up to an open arcade round a pool in the dunes at sunset. It runs in the browser on three.js with no build step, and every texture and object is generated in code.

**Play it: https://dan-k391.github.io/dreamcore/**

There are 29 places to find. The pause panel keeps count, and a short notice names each new one as you walk in.

<p>
<img src="docs/img/lido.jpg" width="49%" alt="A pool court open to the sky, white pillars standing in still water under cumulus clouds">
<img src="docs/img/oasis.jpg" width="49%" alt="A pool ringed by date palms and reeds in open desert, the low sun on the water">
<img src="docs/img/cenote.jpg" width="49%" alt="A cenote: sun shafts falling through a hole in the rock onto a lagoon, a lantern-lit boardwalk along its edge">
<img src="docs/img/baths.jpg" width="49%" alt="A round pool in a great tiled hall under strips of light">
<img src="docs/img/glasshouse.jpg" width="49%" alt="A Victorian glasshouse at dusk">
<img src="docs/img/terrace.jpg" width="49%" alt="A colonnaded terrace above the clouds at sunset">
<img src="docs/img/night-hall.jpg" width="49%" alt="A dark green pool hall at night with a water slide">
<img src="docs/img/metro.jpg" width="49%" alt="A metro platform after the last train">
<img src="docs/img/lounge.jpg" width="49%" alt="A sunken lounge under a round skylight">
<img src="docs/img/courts.jpg" width="49%" alt="Floodlit tennis courts at blue hour">
</p>

## Controls

| Key | Action |
| --- | --- |
| Click | enter (captures the mouse) |
| Mouse | look |
| W A S D | walk |
| Shift | run |
| Space | jump |
| Ctrl | crouch |
| E | open or close a door, press a lift button |
| C | zoom |
| ← / → | turn (when the mouse can't be captured) |
| P or Esc | pause and settings (sound, visual quality, resolution, language: English or 中文, following the browser by default) |
| F | show or hide the fps readout |
| G | show or hide where you stand and look (copied to the clipboard) |
| M | mute |
| V | noclip: fly through walls (Space up, X down, Shift faster) |

## Run it locally

```bash
node tools/serve.mjs 8200
```

Then open http://127.0.0.1:8200/.

Or open `dreamcore.html` straight from disk: the whole game in one file, no server or network needed. Rebuild it after changing code with `node tools/bundle.mjs`.
 How the project is built and tested: [AGENTS.md](AGENTS.md) and [docs/](docs/).
