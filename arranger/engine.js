"use strict"

const $ = id => document.getElementById(id)
const decode = id => Uint8Array.from(atob($(id).textContent), c => c.charCodeAt(0))
const engine = new WebAssembly.Module(decode("module"))
const rate = 24000
const maxFrames = rate * 240
const block = 32768
const maxBytes = maxFrames * 4 + 1100000
const decoder = new TextDecoder("utf-8", {fatal:true})

function openSession(bytes, title) {
  if (bytes.length > maxBytes) throw Error("Session exceeds four minutes of sources")
  const wasm = new WebAssembly.Instance(engine).exports
  const allocate = length => wasm.blood_alloc(length, 8)
  const base = allocate(bytes.length)
  new Uint8Array(wasm.memory.buffer, base, bytes.length).set(bytes)
  if (!wasm.validPacket(base, bytes.length)) throw Error("Invalid SLX session")
  const header = new DataView(bytes.buffer, bytes.byteOffset, 16)
  const words = header.getUint32(4, true)
  const labelBytes = header.getUint32(8, true)
  const frames = header.getUint32(12, true)
  const layout = [base + 16, words]
  const labels = [base + 16 + words * 8, labelBytes]
  if (!wasm.validNames(...layout, ...labels)) throw Error("Invalid tracks or names")
  const pool = [allocate(frames * 8), frames * 2]
  const temp = allocate(524288)
  const bus = allocate(block * 8)
  const output = allocate(block * 8)
  const meter = allocate(16)
  const memory = wasm.memory.buffer
  const packet = new Uint8Array(memory, base, bytes.length)
  const state = new BigUint64Array(memory, ...layout)
  if (state[9] !== BigInt(frames) || Number(state[4]) > maxFrames) throw Error("Check source lengths and four-minute timeline limit")
  const pcm = new Int32Array(memory, ...pool)
  const raw = new DataView(memory, labels[0] + labels[1], frames * 4)
  for (let i = 0; i < pcm.length; i++) pcm[i] = raw.getInt16(i * 2, true)
  const names = new Uint8Array(memory, ...labels)
  const pointers = new DataView(memory, ...labels)
  const start = i => pointers.getUint32(4*i, true)
  const label = i => decoder.decode(names.subarray(start(i), start(i+1)))
  const list = (n, fn) => Array.from({length:Number(n)}, (_, i) => fn(i))
  const sources = list(state[6], i => ({name:label(i*2), path:label(i*2+1)}))
  const tracks = list(state[5], i => label(sources.length*2+i))
  const cues = list(state[8], i => label(sources.length*2+tracks.length+i))
  const get = i => Number(state[i])
  const ptr = (fn,i) => Number(wasm[fn](BigInt(i)))
  const values = (fn,i,n) => list(n, k => get(ptr(fn,i)+k))
  const call = (fn,...args) => wasm[fn](...layout,...args.map(BigInt))
  const clip = i => values("mixClip",i,8)
  const track = i => values("mixTrack",i,4)
  const cue = i => get(ptr("mixCue",i))
  const duration = i => get(ptr("mixSource",i)+1)
  const points = i => list(track(i)[3], j => list(3, k => get(ptr("mixRide",i)+3*j+k)))
  const snap = (frame,ticks) => Number(wasm.snapFrame(state[1],BigInt(frame),BigInt(ticks)))
  function text() {
    const n = Number(wasm.writeLayout(...layout,...labels,temp,524288))
    if (!n) throw Error("Mix exceeds 512 KiB. Save the session instead.")
    return new Uint8Array(memory,temp,n).slice()
  }
  function columns(i,width) {
    if (!wasm.regionColumns(...layout,...pool,BigInt(i),temp,width*2)) throw Error("Invalid waveform width")
    return new Int32Array(memory,temp,width*2)
  }
  function render(first=0,end=get(4),stem=0) {
    const headerSize = Number(wasm.mixHeader(...layout,...labels,BigInt(first),BigInt(end),temp,524288))
    if (!headerSize) throw Error("Select a nonempty interval")
    const header = new Uint8Array(memory,temp,headerSize).slice()
    const samples = new Int16Array((end-first)*2)
    const levels = new BigUint64Array(memory,meter,2)
    let peak = 0, clipped = 0
    for (let pos=first; pos<end; pos+=block) {
      const n = Math.min(block,end-pos)*2
      if (!wasm.renderLayout(...layout,...pool,BigInt(pos),BigInt(stem),bus,n,output,n)
          || !wasm.limitLayout(output,n,meter,2)) throw Error("Invalid audio window")
      samples.set(new Int32Array(memory,output,n), (pos-first)*2)
      peak = Math.max(peak,Number(levels[0]))
      clipped += Number(levels[1])
    }
    return {header,samples,peak,clipped}
  }
  return {state,packet,get,clip,track,cue,duration,points,snap,sources,tracks,cues,title,call,text,columns,render}
}
