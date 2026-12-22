"use strict"

const $ = id => document.getElementById(id)
const num = id => Number($(id).value)
const all = (node,selector) => Array.from(node.querySelectorAll(selector))
const moduleData = Uint8Array.from(atob($("module").textContent),c=>c.charCodeAt(0))
const binary = new WebAssembly.Module(moduleData)

function openPerformance(doc=document) {
  const wasm = new WebAssembly.Instance(binary).exports
  const domain = doc.getElementById("plan").content.textContent.split(" ").map(BigInt)
  const names = doc.getElementById("ensemble").dataset.names.split(" ")
  const focus = doc.getElementById("ensemble").dataset.selection
  const rate = Number(domain[2]), channels = Number(domain[3])
  const part = names.map(name=>({name,level:100,mute:false,solo:focus===name}))
  const allocate = bytes => wasm.blood_alloc(bytes,8)
  const plan = [allocate(domain.length*8),domain.length]
  const faders = [allocate(names.length*8),names.length]
  const block = 65536
  const output = allocate(block*channels*4)
  const levels = allocate(16)
  const header = allocate(44)
  const memory = wasm.memory.buffer
  new BigUint64Array(memory,...plan).set(domain)
  if (!wasm.validPractice(...plan) || domain[4]!==BigInt(part.length)) throw Error("Invalid performance data")
  const scaled = (frame,speed) => Number(wasm.practiceFrame(BigInt(frame),BigInt(speed)))
  function gains() {
    const solo = part.some(p=>p.solo)
    return part.map(p=>p.mute || (solo && !p.solo) ? 0 : p.level)
  }
  function render(first,end,speed,click) {
    const offset = scaled(first,speed)
    const length = scaled(end,speed)-offset
    if (length>11520000) throw Error("Choose fewer bars or a faster speed")
    if (!wasm.practiceHeader(header,44,BigInt(rate),BigInt(channels),BigInt(length))) throw Error("Empty range")
    const samples = new Int16Array(length*channels)
    const stats = new BigUint64Array(memory,levels,2)
    new BigUint64Array(memory,...faders).set(gains().map(BigInt))
    let peak = 0, clipped = 0
    for (let at=0;at<length;at+=block) {
      const n = Math.min(block,length-at)*channels
      if (!wasm.practiceBlock(...plan,...faders,BigInt(speed),BigInt(click),BigInt(offset+at),output,n)
          || !wasm.limitLayout(output,n,levels,2)) throw Error("Invalid practice window")
      samples.set(new Int32Array(memory,output,n),at*channels)
      peak = Math.max(peak,Number(stats[0]))
      clipped += Number(stats[1])
    }
    return {header:new Uint8Array(memory,header,44).slice(),samples,peak,clipped}
  }
  function audition(index,key) {
    const length = Math.floor(rate*.42)
    if (!wasm.audition(output,length,domain[8+index*7],BigInt(key),BigInt(rate))) throw Error("Unknown key")
    return new Int32Array(memory,output,length).slice()
  }
  function countIn(bpm,speed,bars,volume) {
    const {beats,unit} = doc.getElementById("ensemble").dataset
    const args = [rate,bpm,beats,unit,speed,bars].map(BigInt)
    const n = Number(wasm.countFrames(...args))
    if (!n || n>rate*60) throw Error("Choose a shorter count-in")
    const lead = new WebAssembly.Instance(binary).exports
    const at = lead.blood_alloc(4*n,8)
    if (!lead.countAudio(at,n,...args,BigInt(volume))) throw Error("Invalid count-in")
    return new Int32Array(lead.memory.buffer,at,n)
  }
  return {part,rate,channels,render,audition,gains,scaled,countIn}
}
