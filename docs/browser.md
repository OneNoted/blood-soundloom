# The library in a web page

The website, Studio, the arranger and the score editor all use one WebAssembly file. You can use it in a page of your own.

```sh
mise run wasm
```

This writes `build/soundloom.wasm`, 1.2 to 1.5 MB depending on the version of Blood, or 400 to 450 KB compressed. [`web/engine.js`](../web/engine.js) is a small module that talks to it.

```js
import {Engine} from "./engine.js"

const engine = await Engine.load("rehearsal", fetch("soundloom.wasm"))
const source = await (await fetch("tune.staff")).text()

const {body, parts, rate, stereo, findings} = engine.ask("review", {source, title: "Tune", part: null})
document.querySelector("#paper").innerHTML = body

const frames = Number(document.querySelector("#paper main").dataset.frames)
const settings = {speed: 100, click: 0, levels: parts.map(() => 100)}
engine.ask("play", {settings, start: 0, end: frames})
const wav = engine.file()
```

`Engine.load` takes the name of a page, `rehearsal`, `studio` or `arranger`, which decides what you can ask. `ask` returns an object, or throws `Refused` with a `message` and, if there is one, the `line` of the score. `file` returns the bytes that the last answer came with: a WAV file here, MIDI after `midi`.

`body` is sheet music as SVG inside a `main` element. The library escapes the title and accepts only letters, digits and underscores in names, so a score from a stranger cannot bring markup of its own. Notes carry their line, column, pitch and frames in `data-` attributes.

| Ask the `rehearsal` | Get |
| --- | --- |
| `review` | Sheet music and findings for a source |
| `change` | A new source with one note edited |
| `suggest`, `resolve` | Repairs for a finding, and the source with one applied |
| `rekey`, `register`, `voice` | A new source in another key or octave, or with its voices filled in |
| `play`, `audition` | Sound for a range of frames, or for one note |
| `midi`, `musicxml`, `import` | Files for other programs, and a source from MusicXML |

[`wasm/rehearsal.blood`](../wasm/rehearsal.blood), [`wasm/studio.blood`](../wasm/studio.blood) and [`wasm/arranger.blood`](../wasm/arranger.blood) list every question with its fields. [`site/loom.js`](../site/loom.js) is a complete example.

Below that, the file exports four functions: `soundloom_open` starts a session, `soundloom_ask` takes a request in JSON and a file, `soundloom_read` copies the answer out and `soundloom_close` ends the session. Calls run where you make them, so ask for long recordings in a worker.
