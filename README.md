# Inferno

A 98-second descent through the nine circles of Dante's Hell, drawn live in the browser with [Three.js](https://threejs.org) and finished like an old oil painting.

**[Open the live page](https://bybardia.github.io/inferno/)** (15 MB, runs on your graphics card) or **[watch the film](https://bybardia.github.io/inferno/film/)** (720p video, 31 MB)

[![Dante and Virgil on a cliff above the circles of Hell](docs/poster.jpg)](https://bybardia.github.io/inferno/)

Everything is made by code. The figures, trees and rocks are sculpted as signed distance fields, and the soundtrack is synthesised from nothing. The verses are from Longfellow's 1867 translation.

## Build the page

You need [Node.js](https://nodejs.org).

```
npm install
node tools/html.mjs
```

Then open `dist/inferno.html`. It is one file that holds the code, sculptures, fonts and sound, and it works offline.

Space plays and pauses, and the keys 1 to 9 jump to a circle.

## Rebuild the parts

| Command | Makes |
|---|---|
| `node tools/sculpt.mjs` | the raw sculptures, in `assets/meshes/` |
| `node tools/pack.mjs` | `assets/meshes.pack`, from the raw sculptures |
| `bash tools/master.sh <folder>` | `assets/score.mp3`, the soundtrack (needs ffmpeg) |
| `node tools/render.mjs out.mp4 1280 720 30 4 0 98` | a silent video of the film (needs ffmpeg) |

`render.mjs` was written for Windows and uses Microsoft Edge. On another system, change the `EDGE` path and the `--use-angle` flag in `tools/browser.mjs`. A full render is heavy work for the graphics card.

## License

The code is under the [MIT License](LICENSE). The film, soundtrack and sculptures are under [CC BY 4.0](LICENSE-MEDIA.md). Three.js (MIT) and the fonts Uncial Antiqua and Almendra (SIL Open Font License 1.1) keep their own licenses.

Made with Claude Code.
