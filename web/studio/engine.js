
const rate = 24000
const engine = await Engine.start("studio", $("engine").textContent)
let view = engine.ask("look")
let rendering, context, source, started

const letter = index => "ABCDEFGH"[index]
const stepOf = (pattern, lane, step) => view.steps[(pattern * 8 + lane) * 16 + step]

function audio() {
  context ??= new AudioContext()
  if (context.state === "suspended") context.resume()
  return context
}

function playSamples(samples, channels, position, loop) {
  const player = sound(audio(), samples, channels, rate)
  player.loop = loop
  player.start(0, player.buffer.duration * position)
  return player
}

const progress = () => source ? (context.currentTime - started) / source.buffer.duration % 1 : 0

function transport() {
  const fraction = progress()
  source?.stop()
  source = playSamples(rendering.samples, 2, fraction, true)
  started = context.currentTime - source.buffer.duration * fraction
}

function mix(pattern) {
  const facts = engine.ask("play", {pattern})
  const wav = engine.file()
  rendering = {...facts, pattern, wav, samples: new Int16Array(wav.buffer, 44)}
  return rendering.samples
}

function audition(lane, key) {
  engine.ask("audition", {lane, key})
  playSamples(new Int16Array(engine.file().buffer), 1, 0, false)
}

function fileOf(ask, fields) {
  engine.ask(ask, fields)
  return engine.file()
}

const wavBytes = () => rendering.wav
const midiBytes = () => fileOf("midi", {pattern: rendering.pattern})
const sessionBytes = () => fileOf("save")
const trackerText = () => new TextDecoder().decode(fileOf("read"))
