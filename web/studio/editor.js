
const say = text => $("notice").textContent = text
const two = n => String(n).padStart(2, "0")
const voices = ["triangle", "square", "pulse", "saw", "pluck", "drums", "sine", "organ", "bell", "pad"]
const titled = name => name[0].toUpperCase() + name.slice(1)
const instruments = Object.fromEntries(voices.map(name => [name, titled(name)]))
const drums = {36: "Kick", 38: "Snare", 39: "Clap", 42: "Hat", 45: "Tom", 46: "Open"}
const pitches = Object.fromEntries(Array.from({length: 96}, (_, i) =>
  [i + 12, "C C♯ D D♯ E F F♯ G G♯ A A♯ B".split(" ")[i % 12] + Math.floor(i / 12)]))
const palette = ["#ffa777", "#ffd07f", "#f0df89", "#92dfc5", "#81c8f2", "#a4b1f4", "#d0a6e8", "#ef9bb7"]
const mixer = {bpm: "bpm", swing: "swing", volume: "master", delay: "echo", time: "echo_steps", tone: "darken", drive: "drive"}
const envelope = ["attack", "decay", "sustain", "release"]
let pattern = 0, row = 3, step = 0, bar = 0, clipboard = null, changed = false
const lane = () => view.lanes[row]
const note = () => stepOf(pattern, row, step)
const kit = () => lane().voice === "drums"
const looped = () => $("mode").selectedIndex === 0 ? null : pattern

function button(parent, text, action, title) {
  const node = make(parent, "button", "", text)
  node.onclick = action
  if (title) node.title = title
  return node
}

function choices(select, values) {
  select.replaceChildren(...Object.entries(values).map(([value, text]) => new Option(text, value)))
}

function control(panel, id, label, options, apply) {
  const wrap = document.createElement("label")
  wrap.textContent = label
  const range = Array.isArray(options)
  const field = document.createElement(range ? "input" : "select")
  field.id = id
  if (range) {
    field.type = "range"
    field.min = options[0]
    field.max = options[1]
    const reading = make(wrap, "output")
    reading.id = id + "Value"
    field.oninput = () => reading.value = field.value
  } else choices(field, options)
  field.onchange = () => apply(isNaN(field.value) ? field.value : Number(field.value))
  wrap.append(field)
  ;($(panel).querySelector(".fields") || $(panel)).append(wrap)
}

function show(id, value) {
  $(id).value = value
  if ($(id + "Value")) $(id + "Value").value = value
}

function change(ask, fields, message, file) {
  try {
    view = engine.ask(ask, fields, file)
  } catch (error) {
    say(error.message)
    refresh(false)
    return false
  }
  changed = true
  say(view.note || message)
  refresh()
  return true
}

const edit = (name, fields, message = "Edited") => change("edit", {edit: {[name]: fields}}, message)

function changeLane(fields) {
  const {voice, gain, pan, root, muted} = lane()
  edit("SetLane", {lane: row, voice, gain, pan, root, muted, ...fields})
}

const written = ({key, velocity, gate, hits, hold}) =>
  ({key, velocity, gate, play: hold > 1 ? {Hold: {steps: hold}} : {Hits: {count: hits}}})

function changeNote(fields) {
  edit("SetStep", {cell: {pattern, lane: row, step}, step: written({...note(), ...fields})})
}

const toggle = () => changeNote({key: note().key === null ? lane().root : null})

function configure() {
  const ranges = [[4, 128], [0, 508], [0, 100], [4, 128]]
  envelope.forEach((id, i) => {
    control("shape", id, titled(id), ranges[i], () =>
      edit("SetEnvelope", {lane: row, envelope: Object.fromEntries(envelope.map(name => [name, Number($(name).value)]))}))
    $(id).step = i === 2 ? 1 : 4
  })
  for (const [panel, id, label, low, high] of [
    ["clock", "bpm", "BPM", 60, 220], ["clock", "swing", "Swing", 0, 40], ["clock", "volume", "Master", 0, 100],
    ["effects", "delay", "Echo", 0, 100], ["effects", "time", "Echo steps", 1, 8],
    ["effects", "tone", "Darken", 0, 100], ["effects", "drive", "Drive", 0, 100],
  ]) control(panel, id, label, [low, high], n => edit("SetMix", {mix: {...view.mix, [mixer[id]]: n}}))
  control("channel", "instrument", "Voice", instruments, voice => changeLane(voice === "drums" ? {voice, root: 36} : {voice}))
  control("channel", "root", "Key", pitches, root => changeLane({root}))
  control("channel", "gain", "Level", [0, 100], gain => changeLane({gain}))
  control("channel", "pan", "Pan", [0, 100], pan => changeLane({pan}))
  control("detail", "index", "Step", [1, 16], n => { step = n - 1; refresh(false) })
  control("detail", "pitch", "Pitch", pitches, key => changeNote({key: key || null}))
  control("detail", "velocity", "Velocity", [1, 100], velocity => changeNote({velocity}))
  control("detail", "gate", "Gate", [1, 100], gate => changeNote({gate}))
  control("detail", "hits", "Hits", [1, 4], hits => changeNote({hits, hold: 1}))
  control("detail", "hold", "Hold steps", [1, 252], () => {})
  $("hold").type = "number"
  $("hold").onchange = () => {
    const hold = $("hold").valueAsNumber
    if (Number.isInteger(hold) && hold >= 1 && hold <= 252) changeNote({hits: 1, hold})
    else controls()
  }
  $("holdValue").hidden = true
  control("generator", "pulses", "Notes", [1, 16], () => {})
  control("generator", "phase", "Start", [1, 16], () => {})
  control("generator", "scale", "Scale", {OneKey: "One key", Major: "Major", Minor: "Minor", Pentatonic: "Minor pentatonic"}, () => {})
  show("pulses", 5)
  show("phase", 1)
}

function controls() {
  const {voice, gain, pan, root, sampled, envelope: shape} = lane()
  const {key, velocity, gate, hits, hold} = note()
  $("sample").textContent = sampled ? "Edit sample" : "Load sample"
  for (const name of envelope) show(name, shape[name])
  for (const [id, name] of Object.entries(mixer)) show(id, view.mix[name])
  choices($("root"), kit() ? drums : pitches)
  choices($("pitch"), {0: "Rest", ...(kit() ? drums : pitches)})
  for (const [id, value] of Object.entries({instrument: voice, root, gain, pan, index: step + 1, pitch: key ?? 0, velocity, gate, hits, hold})) show(id, value)
  $("toggle").textContent = key === null ? "Add" : "Remove"
  $("scale").disabled = $("up").disabled = $("down").disabled = kit()
  $("undo").disabled = !view.undo
  $("redo").disabled = !view.redo
  $("channel").querySelector("h2").textContent = "Lane " + two(row + 1)
  $("detail").querySelector("h2").textContent = letter(pattern) + " / " + two(step + 1)
  document.body.style.setProperty("--lane", palette[row])
}

function strips() {
  const bars = view.playlist
  $("patterns").replaceChildren()
  for (let i = 0; i < 8; i++) {
    const node = button($("patterns"), letter(i), () => { pattern = i; refresh(looped() !== null) })
    node.setAttribute("aria-pressed", pattern === i)
  }
  bar = Math.min(bar, bars.length - 1)
  $("bars").replaceChildren()
  bars.forEach((played, i) => {
    const node = button($("bars"), letter(played), () => { bar = i; pattern = played; refresh(looped() !== null) }, "Bar " + (i + 1))
    node.setAttribute("aria-pressed", bar === i)
  })
  $("append").textContent = "+ " + letter(pattern)
  $("append").disabled = bars.length === 16
  $("remove").disabled = bars.length === 1
}

function makeGrid() {
  const grid = $("grid")
  make(grid, "strong", "", "Sequence")
  for (let i = 0; i < 16; i++) make(grid, "span", "", two(i + 1)).id = "tick" + i
  for (let r = 0; r < 8; r++) {
    const strip = make(grid, "div", "strip")
    strip.style.setProperty("--ink", palette[r])
    button(strip, "", () => { row = r; refresh(false) }).id = "name" + r
    button(strip, "M", () => { row = r; changeLane({muted: !lane().muted}) }, "Mute lane " + (r + 1)).id = "mute" + r
    for (let i = 0; i < 16; i++) {
      const pad = button(grid, "", e => {
        row = r
        step = i
        if (e.shiftKey) refresh(false)
        else toggle()
      })
      pad.className = "pad"
      pad.style.setProperty("--ink", palette[r])
      pad.id = "pad" + r + "-" + i
      pad.tabIndex = -1
    }
  }
}

function paint() {
  view.lanes.forEach(({voice, root, muted, sampled}, r) => {
    const names = voice === "drums" ? drums : pitches
    $("name" + r).textContent = two(r + 1) + "  " + (sampled ? "Sample" : voice === "drums" ? names[root] : instruments[voice])
    $("name" + r).setAttribute("aria-pressed", r === row)
    $("mute" + r).setAttribute("aria-pressed", muted)
    for (let i = 0; i < 16; i++) {
      const pad = $("pad" + r + "-" + i)
      const {key, velocity, hits, hold} = stepOf(pattern, r, i)
      pad.textContent = names[key] ?? ""
      pad.classList.toggle("chosen", r === row && step === i)
      pad.classList.toggle("muted", muted)
      pad.classList.toggle("beat", i % 4 === 0)
      pad.setAttribute("aria-pressed", key !== null)
      pad.setAttribute("aria-label", "Lane " + (r + 1) + ", step " + (i + 1) + ", " + (names[key] ?? "rest"))
      pad.dataset.hits = key === null ? "" : hold > 1 ? "↔" + hold : "•".repeat(hits)
      pad.style.setProperty("--vel", velocity + "%")
    }
  })
}

function draw(samples) {
  const canvas = $("scope")
  const ctx = canvas.getContext("2d")
  const {width, height} = canvas
  ctx.clearRect(0, 0, width, height)
  ctx.fillStyle = "#92dfc5"
  for (let x = 0; x < width; x++) {
    let peak = 0
    const end = Math.floor((x + 1) * samples.length / width)
    for (let i = Math.floor(x * samples.length / width); i < end; i++) peak = Math.max(peak, Math.abs(samples[i]))
    const tall = Math.max(2, peak * height / 32768)
    ctx.fillRect(x, (height - tall) / 2, 1, tall)
  }
}

function refresh(remix = true) {
  strips()
  controls()
  paint()
  if (!$("roll").hidden) renderRoll()
  if (!remix) return
  draw(mix(looped()))
  if (source) transport()
}

function play() {
  if (source) {
    disarm()
    source.stop()
    source = null
  } else transport()
  $("play").textContent = source ? "■ Stop" : "▶ Play"
}

function progressLoop() {
  const frame = progress() * rendering.frames
  const current = source ? rendering.steps.findLastIndex(start => start <= frame) : 0
  const playing = Math.floor(current / 16)
  for (const tick of $("roll").hidden ? ["tick"] : ["tick", "rollTick"]) {
    for (let i = 0; i < 16; i++) $(tick + i).classList.toggle("playing", !!source && i === current % 16)
  }
  $("position").textContent = two(playing + 1) + "." + two(current % 16 + 1)
  Array.from($("bars").children).forEach((node, i) => node.classList.toggle("playing", !!source && looped() === null && i === playing))
  requestAnimationFrame(progressLoop)
}

function fill(count) {
  edit("Fill", {pattern, lane: row, count, from: Number($("phase").value) - 1, ladder: kit() ? "OneKey" : $("scale").value})
}

function startOver(message, ask, fields, file) {
  disarm()
  if (!change(ask, fields, message, file)) return
  pattern = bar = step = 0
  refresh()
}

function applyText() {
  try {
    view = engine.ask("write", {text: $("code").value})
  } catch (error) {
    $("issue").textContent = error.message
    if (!error.line) return
    const lines = $("code").value.split("\n")
    const start = lines.slice(0, error.line - 1).reduce((sum, line) => sum + line.length + 1, 0)
    $("code").focus()
    $("code").setSelectionRange(start, start + (lines[error.line - 1] || "").length)
    return
  }
  $("issue").textContent = ""
  changed = true
  $("tracker").close()
  say("Tracker updated")
  refresh()
}

async function openFile(file) {
  if (!file) return
  if (file.size > 4194304) return say("File exceeds session capacity")
  $("mode").selectedIndex = 0
  startOver("Opened " + file.name, "open", {}, new Uint8Array(await file.arrayBuffer()))
}

function bind() {
  $("text").onclick = () => {
    $("code").value = trackerText()
    $("issue").textContent = ""
    $("tracker").showModal()
  }
  $("cancel").onclick = () => $("tracker").close()
  $("saveText").onclick = () => download($("code").value, "soundloom.slt", "text/plain")
  $("apply").onclick = applyText
  $("help").onclick = () => document.querySelector("dialog").showModal()
  $("mode").onchange = () => { disarm(); refresh() }
  $("play").onclick = play
  $("listen").onclick = () => audition(row, note().key ?? lane().root)
  $("toggle").onclick = toggle
  $("demo").onclick = () => { row = 3; startOver("Demo loaded", "new", {demo: true}) }
  $("empty").onclick = () => { row = 3; startOver("Empty project", "new", {demo: false}) }
  $("undo").onclick = () => change("undo", {}, "Undone")
  $("redo").onclick = () => change("redo", {}, "Redone")
  $("copy").onclick = () => {
    clipboard = view.steps.slice(pattern * 128, (pattern + 1) * 128).map(written)
    $("paste").disabled = false
    say("Copied " + letter(pattern))
  }
  $("paste").onclick = () => edit("Paste", {pattern, steps: clipboard})
  $("append").onclick = () => edit("InsertBar", {at: view.playlist.length, pattern})
  $("remove").onclick = () => edit("RemoveBar", {at: bar})
  $("fill").onclick = () => fill(Number($("pulses").value))
  $("clear").onclick = () => fill(0)
  for (const [id, semitones] of [["down", -12], ["up", 12]]) $(id).onclick = () => edit("Transpose", {pattern, lane: row, semitones})
  for (const [id, steps] of [["back", 15], ["forward", 1]]) $(id).onclick = () => edit("Rotate", {pattern, lane: row, steps})
  $("midi").onclick = () => download(midiBytes(), "soundloom.mid", "audio/midi")
  $("wav").onclick = () => download(wavBytes(), "soundloom.wav", "audio/wav")
  $("save").onclick = () => {
    download(sessionBytes(), "soundloom." + (view.lanes.some(known => known.sampled) ? "slb" : "slp"))
    changed = false
    say("Project downloaded")
  }
  $("open").onclick = () => $("file").click()
  $("file").onchange = async e => {
    const file = e.target.files[0]
    await openFile(file)
    e.target.value = ""
  }
  window.addEventListener("beforeunload", e => {
    if (changed) { e.preventDefault(); e.returnValue = true }
  })
  document.addEventListener("keydown", e => {
    if (document.querySelector("dialog[open]") || e.target.matches("input,select")) return
    if (e.code === "Space") {
      e.preventDefault()
      if (!e.repeat) play()
      return
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
      e.preventDefault()
      $(e.shiftKey ? "redo" : "undo").click()
      return
    }
    if (!e.target.closest("#steps")) return
    if (e.key === "ArrowLeft") step = (step + 15) % 16
    else if (e.key === "ArrowRight") step = (step + 1) % 16
    else if (e.key === "ArrowUp") row = (row + 7) % 8
    else if (e.key === "ArrowDown") row = (row + 1) % 8
    else if (e.key === "Enter" && !e.target.matches("button")) toggle()
    else return
    e.preventDefault()
    $("steps").focus()
    refresh(false)
    $("pad" + row + "-" + step).scrollIntoView({block: "nearest", inline: "nearest"})
  })
}
