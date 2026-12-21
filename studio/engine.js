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

function audition(kind, key) {
  const count = rate / 4
  if (wasm.audition(scratch, count, BigInt(kind), BigInt(key), BigInt(rate))) {
    const preview = new Int32Array(wasm.memory.buffer, scratch, count)
    playSamples(preview.map(value => value / 4), 1, 0, false)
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
