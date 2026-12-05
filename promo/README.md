# promo/ — the Ac0rn promo film

A 48-second, 1920×1080, 60 fps film that explains what Ac0rn does: your bills hold your carbon footprint, find your building on the map of Oakville, add your bills, see your number, cut what pays first.

The finished video is `ac0rn-promo.mp4`. Everything else here is the source that draws it.

## How it is made

Every frame is code. `index.html` is the whole film on a fixed 1920×1080 stage, and `window.seek(seconds)` draws the exact frame for that moment (no timers, no CSS animations, no randomness), so it can be rendered frame by frame in any order.

```
index.html          the scenes (markup)
film.css            the look: black, hairlines with "+" marks, glass, white ink (same tokens as web/app/globals.css)
film.js             a small keyframe engine, the timeline, the canvas map and the dithered planet
data/buildings.js   9,394 real footprints around Kerr Street, cut from web/public/data/oakville.pmtiles
assets/dashboard.jpg  a screenshot of the current dashboard in demo mode
fonts/              Host Grotesk and Geist Mono (SIL Open Font License), the fonts the site uses
scripts/            extract-buildings.mjs, stills.mjs, render.mjs, sound.py
```

Open `index.html` in a browser to watch it loop. Click (or press space) to play it with sound once `out/audio.m4a` exists. `index.html?t=12.5` shows a single moment.

## Re-render

Needs Node with Playwright (Chromium), ffmpeg, and Python 3 with numpy and scipy.

```bash
cd promo
node scripts/render.mjs --cues     # writes out/cues.json: when each sound effect happens
python3 scripts/sound.py           # writes out/audio.wav: music and sound effects, all synthesised
node scripts/render.mjs            # draws 2,880 frames, encodes out/ac0rn-promo.mp4 with the audio
cp out/ac0rn-promo.mp4 .
```

`node scripts/stills.mjs 2.8 13.8 45` draws single frames into `out/stills/` for checking. `out/` is not committed.

To change the film, edit the timeline in `film.js`. Sound effects follow automatically: the timeline calls `cue("click", 12.6)` next to the move it belongs to, and `sound.py` reads those cues.

If the map data or the dashboard changes:

```bash
node scripts/extract-buildings.mjs   # rebuilds data/buildings.js (run `npm install` in web/ first)
```

and retake `assets/dashboard.jpg` from the running app (`/b/<id>` in demo mode, 1440 px wide at 1.25×).

## Where the numbers come from

Nothing on screen is invented.

| On screen | Source |
|---|---|
| 71,624 buildings; 572 kt CO₂e a year; the headlines and step text | the landing page, `web/components/landing/landing-sections.tsx` |
| Kerr Street Café (demo): 46.0 t CO₂e, scopes 11.5 / 3.30 / 31.3 t, the bill rows, the three cuts, $1,216 a year | the engine (`api/app/engine/core.py`) run on the demo seed (`api/app/seed.py`), as the dashboard shows them |
| Emission factors and their sources | `api/app/engine/data/factors.json`, as listed under "Factors used" |
| Building shapes, heights and greys | `oakville.pmtiles`, with the colour steps from `web/components/map/map-style.ts` |

The café is sample data and is labelled "(demo)" wherever it appears. It has no footprint of its own, so the film highlights the real building nearest its pin. Building heights are drawn 1.45× taller than the data so the town reads at film scale.

## Sound

`scripts/sound.py` synthesises everything: a 120 BPM bed (pad, bass, plucked arpeggio, drums) and the effects (whooshes on cuts, ticks for typing and counting, clicks, bells where the numbers land). There are no samples, so there is nothing to license. The mix is set to about −15 LUFS with peaks under −1 dBFS.

## Credits

Buildings © Town of Oakville (Open Government Licence). Emission factors: Environment and Climate Change Canada and the sources listed in `docs/RESEARCH.md`. Motion workflow adapted from the launch-video and motion-effects skills in [charlie947/motion-graphics-skills](https://github.com/charlie947/motion-graphics-skills).
