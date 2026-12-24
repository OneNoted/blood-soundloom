const engine = await Engine.start("rehearsal", $("engine").textContent)
let score = null

const gains = () => {
  const solo = score.parts.some(part => part.solo)
  return score.parts.map(part => part.mute || solo && !part.solo ? 0 : part.level)
}
const settings = () => ({speed: number("speed"), click: number("click"), levels: gains()})
const scaled = frame => Math.floor(frame * 100 / number("speed"))
const pcm = () => new Int16Array(engine.file().buffer)

function perform(ask = "play", fields = {}) {
  const [start, end] = bounds()
  const facts = engine.ask(ask, {settings: settings(), start, end, ...fields})
  const wav = engine.file()
  return {...facts, wav, samples: new Int16Array(wav.buffer, facts.start)}
}
