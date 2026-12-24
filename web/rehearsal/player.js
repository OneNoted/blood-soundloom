let measures, context, player = null, cursor = 0, loop = false
let lastSystem, preview, selectedNote, onNote, onStop
const bounds = () => [measures[number("first")].start, measures[number("last")].end]

function message(text, error = false) {
  $("message").textContent = text
  $("message").classList.toggle("error", error)
}

function safely(action) {
  try { return action() } catch (error) { message(error.message, true) }
}

function vector(parent, tag, attributes) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag)
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value)
  parent.append(node)
  return node
}

function measured(sounding) {
  $("levels").textContent = decibels(sounding.peak) + " dBFS · " + sounding.clipped + " clipped"
  $("levels").classList.toggle("error", sounding.clipped > 0)
  return sounding
}

function startContext() {
  context ??= new AudioContext()
  context.resume().catch(error => message(error.message, true))
}

function timeText(seconds) {
  const tenths = Math.round(seconds * 10) / 10
  return String(Math.floor(tenths / 60)).padStart(2, "0") + ":" + (tenths % 60).toFixed(1).padStart(4, "0")
}

function leaveSystem() {
  if (!lastSystem) return
  lastSystem.line.style.display = "none"
  for (const node of lastSystem.events) node.classList.remove("active")
}

function enterSystem(system) {
  leaveSystem()
  lastSystem = system
  system.line.style.display = ""
  if (!player || !$("follow").checked) return
  const top = $("transport").getBoundingClientRect().bottom
  const rect = system.svg.getBoundingClientRect()
  if (rect.top < top || rect.bottom > innerHeight) window.scrollBy({top: rect.top - top - 12, behavior: "instant"})
}

function show(frame) {
  $("clock").textContent = timeText(frame / score.rate)
  const bar = measures.find(measure => measure.end > frame) || measures.at(-1)
  const {system, beats} = bar
  if (system !== lastSystem) enterSystem(system)
  for (const node of system.events) {
    node.classList.toggle("active", frame >= Number(node.dataset.start) && frame < Number(node.dataset.end))
  }
  const i = Math.min(Math.max(0, beats.findLastIndex(beat => beat.frame <= frame)), beats.length - 2)
  const [from, to] = [beats[i], beats[i + 1]]
  const x = from.x + (to.x - from.x) * (frame - from.frame) / (to.frame - from.frame)
  system.line.setAttribute("transform", "translate(" + x + " 0)")
  const paper = $("paper")
  if (player && $("follow").checked && paper.scrollWidth > paper.clientWidth) {
    const left = system.line.getBoundingClientRect().left
    if (left < 0 || left > innerWidth - 24) paper.scrollLeft += left - 100
  }
  for (const measure of measures) measure.node.classList.toggle("active", bar === measure)
}

function positionNow() {
  if (context.currentTime < player.when) return cursor
  const {start, first, end, speed} = player
  const frames = Math.max(0, Math.floor((context.currentTime - start) * score.rate * speed / 100))
  return loop ? first + frames % (end - first) : Math.min(end, first + frames)
}

function stop(pause = false) {
  onStop?.()
  if (player) {
    if (pause) cursor = positionNow()
    player.lead?.stop()
    player.source.stop()
    cancelAnimationFrame(player.animation)
    player = null
  }
  preview?.stop()
  preview = null
  $("play").textContent = "▶ Play"
  if (measures?.length) show(cursor)
}

function frameLoop() {
  if (!player) return
  const now = positionNow()
  if (now >= player.end) return stop()
  show(now)
  if (context.currentTime < player.when) $("clock").textContent = "−" + (player.when - context.currentTime).toFixed(1)
  player.animation = requestAnimationFrame(frameLoop)
}

function countIn() {
  if (!number("count")) return [null, context.currentTime]
  engine.ask("count_in", {settings: settings(), frame: cursor, bars: number("count"), volume: number("click") || 60})
  const lead = sound(context, pcm(), 1, score.rate)
  const start = context.currentTime + .02
  lead.start(start)
  return [lead, start + lead.buffer.duration]
}

function play(sounding = null) {
  if (player) return stop(true)
  stop()
  startContext()
  const [first, end] = bounds()
  const source = sound(context, measured(sounding ?? perform()).samples, score.channels, score.rate)
  source.loop = loop
  if (cursor < first || cursor >= end) cursor = first
  const offset = (scaled(cursor) - scaled(first)) / score.rate
  const [lead, when] = countIn()
  source.start(when, offset)
  player = {source, lead, when, first, end, start: when - offset, speed: number("speed")}
  lastSystem.line.style.display = "none"
  lastSystem = null
  $("play").textContent = "Ⅱ Pause"
  frameLoop()
}

function chooseNote(note) {
  stop()
  selectedNote?.classList.remove("chosen")
  selectedNote = note
  note.classList.add("chosen")
  const part = Number(note.dataset.part)
  cursor = Number(note.closest(".event").dataset.start)
  show(cursor)
  message(score.parts[part].name + " · " + note.querySelector("title").textContent)
  onNote?.(note)
  startContext()
  engine.ask("audition", {part, key: Number(note.dataset.key)})
  preview = sound(context, pcm(), 1, score.rate)
  preview.start()
}

function chooseBar(i, extend) {
  if (extend) $("last").value = Math.max(number("first"), i)
  else {
    $("first").value = i
    if (number("last") < i) $("last").value = i
  }
  cursor = bounds()[0]
  stop()
}

function locateSystem(svg) {
  const height = svg.viewBox.baseVal.height
  const line = vector(svg, "line", {class: "line", x1: 0, x2: 0, y1: 43, y2: height - 16})
  line.style.display = "none"
  const system = {svg, line, events: all(svg, ".event")}
  const underlay = vector(svg, "g", {})
  svg.prepend(underlay)
  let left = Number(svg.querySelector(".number").getAttribute("x"))
  for (const node of all(svg, ".measure")) {
    const beats = all(node, ".beat,.boundary").map(({dataset}) => ({frame: Number(dataset.frame), x: Number(dataset.x)}))
    const right = beats.at(-1)
    const index = measures.length
    measures.push({start: beats[0].frame, end: right.frame, beats, system, node})
    const seek = vector(underlay, "rect", {class: "seek", x: left, y: 0, width: right.x - left, height})
    left = right.x
    node.onclick = seek.onclick = event => chooseBar(index, event.shiftKey)
    for (const id of ["first", "last"]) $(id).add(new Option(index + 1, index))
  }
  svg.onclick = event => {
    const note = event.target.closest(".note")
    if (note) safely(() => chooseNote(note))
  }
}

function setLevels() {
  stop(true)
  const levels = gains()
  for (const row of all($("paper"), ".music")) row.classList.toggle("quiet", !levels[Number(row.dataset.part)])
  $("levels").textContent = "Ready"
  $("levels").classList.remove("error")
}

function mixer() {
  $("parts").replaceChildren()
  for (const part of score.parts) {
    const label = make($("parts"), "div", "parthead")
    make(label, "strong", "", part.name).title = part.name
    const amount = make(label, "output", "", part.level + "%")
    for (const [mode, other] of [["mute", "solo"], ["solo", "mute"]]) {
      const button = make(label, "button", "", mode[0].toUpperCase())
      button.title = mode + " " + part.name
      button.setAttribute("aria-label", button.title)
      button.setAttribute("aria-pressed", part[mode])
      button.onclick = () => {
        part[mode] = !part[mode]
        part[other] = false
        mixer()
      }
    }
    const slider = make($("parts"), "input")
    Object.assign(slider, {type: "range", min: 0, max: 200, value: part.level})
    slider.setAttribute("aria-label", part.name + " level")
    slider.oninput = () => {
      part.level = Number(slider.value)
      amount.textContent = part.level + "%"
      setLevels()
    }
  }
  setLevels()
}

function mount(facts, focus) {
  score = {
    rate: facts.rate, channels: facts.stereo ? 2 : 1,
    parts: facts.parts.map(name => ({name, level: 100, mute: false, solo: name === focus})),
  }
  selectedNote = lastSystem = null
  measures = []
  cursor = 0
  $("first").replaceChildren()
  $("last").replaceChildren()
  all($("paper"), ".system").forEach(locateSystem)
  $("last").value = measures.length - 1
  mixer()
  fitTransport()
}

const fitTransport = () => document.documentElement.style.setProperty("--top", $("transport").offsetHeight + "px")

$("play").onclick = () => safely(play)
$("back").onclick = () => chooseBar(number("first"), false)
$("whole").onclick = () => {
  $("last").value = measures.length - 1
  chooseBar(0, false)
}
$("loop").onclick = () => {
  if (player && loop && context.currentTime >= player.when) {
    player.start = context.currentTime - (positionNow() - player.first) / score.rate * 100 / player.speed
  }
  loop = !loop
  if (player) player.source.loop = loop
  $("loop").setAttribute("aria-pressed", loop)
}
$("first").onchange = () => chooseBar(number("first"), false)
$("last").onchange = () => chooseBar(number("last"), true)
$("speed").oninput = $("click").oninput = () => {
  $("percent").textContent = number("speed") + "%"
  $("volume").textContent = number("click") ? number("click") + "%" : "Off"
  setLevels()
}
$("reset").onclick = () => {
  for (const part of score.parts) Object.assign(part, {mute: false, solo: false, level: 100})
  mixer()
}
$("print").onclick = () => window.print()
$("wav").onclick = () => safely(() => download(measured(perform()).wav, title + ".wav", "audio/wav"))
window.addEventListener("resize", fitTransport)
window.addEventListener("keydown", event => {
  if (/INPUT|SELECT|TEXTAREA|BUTTON/.test(event.target.tagName) || event.defaultPrevented) return
  if (event.key === " ") $("play").click()
  else if (event.key === "Home") $("back").click()
  else return
  event.preventDefault()
})
