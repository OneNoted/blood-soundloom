const rate = 24000
const engine = await Engine.start("arranger", $("engine").textContent)
let session = null, title = "", unsaved = false

const songEnd = () => session.length
const clipEnd = clip => clip.at + clip.end - clip.start
const snapped = (frame, ticks) => engine.ask("snap", {frame, ticks})

function render(first, end, stem) {
  const facts = engine.ask("play", {track: stem === 0 ? null : stem - 1, start: first, end})
  const wav = engine.file()
  return {...facts, wav, samples: new Int16Array(wav.buffer, facts.start)}
}

function fileOf(ask) {
  engine.ask(ask)
  return engine.file()
}
