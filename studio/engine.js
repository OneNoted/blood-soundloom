"use strict"

const binary = Uint8Array.from(atob(moduleBytes), c => c.charCodeAt(0))
const wasm = new WebAssembly.Instance(new WebAssembly.Module(binary)).exports
const rate = 24000
const size = Number(wasm.size())
const project = [wasm.blood_alloc(size, 8), size]
const capacity = rate * 4 * 16 * 2
const pcm = wasm.blood_alloc(capacity * 4, 8)
const scratch = wasm.blood_alloc(capacity * 4, 8)
const data = new Uint8Array(wasm.memory.buffer, ...project)
const call = (name, ...args) => wasm[name](...project, ...args)
const lane = row => Number(wasm.lane(BigInt(row)))
const cell = (pattern, row, step) => Number(wasm.cell(BigInt(pattern), BigInt(row), BigInt(step)))
const historyBack = [], historyNext = []
let context, source, started, frames, clockBpm, clockSwing, selection

function update(edit) {
  const snapshot = data.slice()
  if (!edit() || !call("valid")) {
    data.set(snapshot)
    return false
  }
  historyBack.push(snapshot)
  if (historyBack.length > 100) historyBack.shift()
  historyNext.length = 0
  return true
}

function restore(from, to) {
  if (!from.length) return
  to.push(data.slice())
  data.set(from.pop())
}

function mix(pattern) {
  selection = BigInt(pattern)
  clockBpm = BigInt(data[3])
  clockSwing = BigInt(data[6])
  frames = Number(call("frames", selection, BigInt(rate)))
  const count = frames * 2
  if (!frames || !call("arrange", selection, BigInt(rate), pcm, count, scratch, count)) {
    throw Error("Cannot render this loop.")
  }
  return new Int32Array(wasm.memory.buffer, pcm, count)
}

function audio() {
  context ??= new AudioContext()
  if (context.state === "suspended") context.resume()
  return context
}

function playSamples(samples, channels, position, loop) {
  const ctx = audio()
  const buffer = ctx.createBuffer(channels, samples.length / channels, rate)
  for (let c = 0; c < channels; c++) {
    const dst = buffer.getChannelData(c)
    for (let i = 0; i < dst.length; i++) dst[i] = samples[i * channels + c] / 32768
  }
  const player = ctx.createBufferSource()
  player.buffer = buffer
  player.loop = loop
  player.connect(ctx.destination)
  player.start(0, buffer.duration * position)
  return player
}

function progress() {
  return source ? ((context.currentTime - started) / source.buffer.duration) % 1 : 0
}

function transport(samples) {
  const fraction = progress()
  source?.stop()
  source = playSamples(samples, 2, fraction, true)
  started = context.currentTime - source.buffer.duration * fraction
}

function audition(row, key) {
  const count = rate / 2
  if (call("preview", BigInt(row), key, BigInt(rate), scratch, count)) {
    const preview = new Int32Array(wasm.memory.buffer, scratch, count)
    playSamples(preview, 1, 0, false)
  }
}

function wavBytes() {
  const bytes = 44 + frames * 4
  if (!wasm.wave(pcm, frames * 2, BigInt(rate), scratch, bytes)) throw Error("Cannot encode this loop.")
  return new Uint8Array(wasm.memory.buffer, scratch, bytes).slice()
}

function download(bytes, extension, type) {
  const link = document.createElement("a")
  link.href = URL.createObjectURL(new Blob([bytes], {type}))
  link.download = "soundloom." + extension
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}

function midiBytes() {
  const count = Number(call("midi", selection, scratch, 100000))
  if (!count) throw Error("Cannot encode this performance.")
  return new Uint8Array(wasm.memory.buffer, scratch, count).slice()
}

function readProject(buffer) {
  if (buffer[0] === 83 && buffer[1] === 76 && buffer[2] === 49) return readTracker(buffer)
  const midi = buffer[0] === 77 && buffer[1] === 84
  if (!midi) {
    if (buffer.length !== size) return "Invalid project length"
    return update(() => { data.set(buffer); return true }) ? "" : "Invalid project data"
  }
  const maxBytes = 1048576
  if (buffer.length > maxBytes) return "MIDI exceeds 1 MiB"
  const failures = [
    "", "Invalid MIDI, expected format 0 or 1", "Use one tempo from 60 through 220 BPM",
    "More than 16 bars", "Unsupported pitch or drum", "More than eight lanes",
    "No notes", "More than eight distinct bars", "Overlapping copies of the same pitch"
  ]
  new Uint8Array(wasm.memory.buffer, scratch, buffer.length).set(buffer)
  let code
  const ok = update(() => {
    code = Number(wasm.importMidi(scratch, buffer.length, ...project, scratch + maxBytes, 2))
    return code === 0
  })
  return ok ? "" : failures[code] || "Invalid performance"
}

function writeTracker() {
  const count = Number(call("trackerText", scratch, 20000))
  if (!count) throw Error("Invalid project")
  return new TextDecoder().decode(new Uint8Array(wasm.memory.buffer, scratch, count))
}

function readTracker(bytes) {
  if (bytes.length > 65536) return "Tracker text exceeds 64 KiB"
  new Uint8Array(wasm.memory.buffer, scratch, bytes.length).set(bytes)
  let line
  const ok = update(() => {
    line = Number(wasm.loadText(scratch, bytes.length, BigInt(bytes.length), ...project))
    return line === 0
  })
  return ok ? "" : "Check tracker line " + line
}
