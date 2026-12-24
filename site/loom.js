import {Engine, Refused} from "./engine.js"
import {address, sent} from "./link.js"
import {Loop} from "./loop.js"
import {Drawing, step} from "./score.js"

const $ = id => document.getElementById(id)
const all = (node, selector) => Array.from(node.querySelectorAll(selector))
const [paper, sheet, roll, lines, prelude] = ["paper", "sheet", "roll", "lines", "prelude"].map($)

const TRIES = {
  "Glass House": [
    ["a faster tempo", "tempo 104", "tempo 152"],
    ["bells for the organ", "wood organ 34 134 63 96", "wood bell 4 700 20 90"],
    ["a wrong note", "F4:36", "F#4:36"],
  ],
  "Lantern Waltz": [
    ["a slower tempo", "tempo 126", "tempo 92"],
    ["bells for the organ", "willow organ 26 114 66 102", "willow bell 4 800 15 120"],
    ["a bar that is too short", "F3 A3+C4 A3+C4", "F3 A3+C4"],
  ],
  "Copper Steps": [
    ["the pattern a fifth higher", "| @home\n| @home", "| @home\n| @home^7"],
    ["quieter strings", "wire 46@40", "wire 18@40"],
    ["an organ for the strings", "wire pluck 3 200 45 90", "wire organ 3 200 45 90"],
  ],
}
const TYPES = {wav: "audio/wav", mid: "audio/midi", musicxml: "application/vnd.recordare.musicxml+xml", staff: "text/plain"}

const loop = new Loop()
const engine = Engine.load("rehearsal", fetch(new URL("soundloom.wasm", import.meta.url)))
let ready = null
let title = "Glass House", original = "", rows = [], fields = new Map(), parts = []
let drawing = null, facts = null, chosen = null, history = [], burst = -Infinity, laid = 0, sounding = 0, frame = 0

const text = () => rows.join("\n") + "\n"
const partOf = line => parts.findLastIndex(part => part.line <= line)

function make(parent, tag, className = "", words = "") {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = words
  parent.append(node)
  return node
}

function button(parent, words, action) {
  const node = make(parent, "button", "", words)
  node.type = "button"
  node.onclick = action
  return node
}

function say(words, broken = false) {
  $("message").textContent = words
  $("verdict").classList.toggle("broken", broken)
  $("offers").replaceChildren()
}

function paint(line) {
  const {words} = fields.get(line)
  words.replaceChildren()
  let column = 1 + (rows[line - 1].startsWith("| ") ? 2 : 0)
  for (const word of rows[line - 1].slice(column - 1).split(/( +)/)) {
    const span = document.createElement("span")
    span.textContent = word
    span.dataset.column = column
    words.append(span)
    column += new TextEncoder().encode(word).length
  }
}

function adopt(node) {
  const line = Number(node.dataset.line)
  const field = {node, line, words: node.querySelector(".words"), input: node.querySelector("input"), isBar: node.classList.contains("bar")}
  field.input.oninput = () => typed(field)
  field.input.onscroll = () => { field.words.scrollLeft = field.input.scrollLeft }
  fields.set(line, field)
  return field
}

function field(parent, line, kind, label) {
  const node = make(parent, "label", "field " + kind)
  node.dataset.line = line
  make(node, "span", "words").setAttribute("aria-hidden", "true")
  const input = make(node, "input")
  Object.assign(input, {type: "text", spellcheck: false, autocomplete: "off", autocapitalize: "off"})
  input.setAttribute("aria-label", label)
  return adopt(node)
}

function readParts() {
  parts = []
  rows.forEach((row, i) => {
    if (row.startsWith("part ")) parts.push({line: i + 1, name: row.split(" ")[1] ?? "", bars: []})
    else if (row.startsWith("| ") && parts.length) parts.at(-1).bars.push(i + 1)
  })
}

function lay() {
  fields.clear()
  prelude.replaceChildren()
  lines.replaceChildren()
  readParts()
  laid = rows.length
  const first = parts[0]?.line ?? laid + 1
  rows.forEach((row, i) => { if (row.trim() && i + 1 < first) field(prelude, i + 1, "", "Line " + (i + 1)) })
  parts.forEach(({line, name, bars}, index) => {
    field(lines, line, "member", "Part " + name).node.dataset.index = index
    bars.forEach((at, bar) => { field(lines, at, "bar", name + ", bar " + (bar + 1)).node.dataset.index = index })
  })
  fill()
}

function fill() {
  for (const {line, input, isBar} of fields.values()) {
    const words = isBar ? rows[line - 1].slice(2) : rows[line - 1]
    if (input.value !== words) input.value = words
    paint(line)
  }
}

function spread() {
  const most = Math.max(0, ...parts.map(({bars}) => bars.length))
  return Array.from({length: most}, (_, i) => ({row: Math.floor(i / 4), left: 176 + 245 * (i % 4), right: 421 + 245 * (i % 4)}))
}

function arrange() {
  const bars = drawing?.bars ?? spread()
  const count = Math.max(1, ...bars.map(({row}) => row + 1))
  sheet.style.setProperty("--rows", count)
  sheet.style.setProperty("--parts", parts.length)
  sheet.style.setProperty("--units", drawing?.width ?? 1166)
  $("bands").replaceChildren(...Array.from({length: count * parts.length}, (_, i) => {
    const band = document.createElement("div")
    band.className = "band"
    band.dataset.index = i % parts.length
    band.style.setProperty("--row", Math.floor(i / parts.length))
    return band
  }))
  for (const part of parts) part.bars.forEach((line, i) => {
    const {style} = fields.get(line).node
    const {row, left, right} = bars[i]
    style.setProperty("--row", row)
    style.setProperty("--from", left)
    style.setProperty("--to", right)
  })
}

function place() {
  drawing.systems.forEach((system, row) => {
    system.style.setProperty("--row", row)
    system.style.setProperty("--wide", system.viewBox.baseVal.width)
    all(system, ".staff").forEach((staff, index) => staff.style.setProperty("--index", index))
    for (const bar of all(system, ".music")) bar.style.setProperty("--index", bar.dataset.part)
  })
  arrange()
}

function equip() {
  drawing.notes.forEach((note, i) => {
    const {name, part} = note.dataset
    note.setAttribute("role", "button")
    note.setAttribute("tabindex", i ? -1 : 0)
    note.setAttribute("aria-label", `${name}, ${parts[part]?.name}, bar ${note.closest(".music").dataset.bar}`)
    note.setAttribute("aria-pressed", "false")
  })
}

function draw(body) {
  const focused = paper.contains(document.activeElement)
  drawing = Drawing.from(paper, body)
  sounding = 0
  place()
  equip()
  mark(focused)
}

function mark(focus = false) {
  for (const node of all(lines, ".chosen")) node.classList.remove("chosen")
  for (const note of drawing.notes) note.setAttribute("aria-pressed", "false")
  if (!chosen) return
  const note = drawing.find(chosen)
  if (!note) return
  chosen.name = note.dataset.name
  for (const other of drawing.notes) other.setAttribute("tabindex", other === note ? 0 : -1)
  note.setAttribute("aria-pressed", "true")
  word(chosen)?.classList.add("chosen")
  if (focus) note.focus({preventScroll: true})
}

const word = ({line, column}) => fields.get(line)?.words.querySelector(`[data-column="${column}"]`)

function blame({line, column}, words) {
  fields.get(line)?.node.classList.add("fault")
  if (drawing && column) drawing.find({line, column})?.classList.add("fault")
  say(words, true)
}

const plain = words => words.replace(/^\d+:\d+ /, "").replace(/\?(?=[A-G])/g, "?\u2060")

function review() {
  for (const node of all(document, ".loom .fault")) node.classList.remove("fault")
  const before = performance.now()
  let next
  try { next = ready.ask("review", {source: text(), title: "", part: null}) } catch (error) {
    if (!(error instanceof Refused)) throw error
    paper.classList.add("stale")
    facts = null
    refresh()
    blame({line: error.line}, plain(error.message))
    return false
  }
  facts = next
  paper.classList.toggle("stale", !facts.body)
  if (facts.body) {
    draw(facts.body)
    $("cost").textContent = (performance.now() - before).toFixed(1) + " milliseconds"
    if (loop.playing) later()
  }
  refresh()
  if (facts.total) offer()
  else describe()
  return !!facts.body
}

function describe() {
  if (!chosen) return say(`${parts.length} parts, ${parts[0].bars.length} bars, no mistakes.`)
  const note = drawing.find(chosen)
  if (!note) return say("No mistakes.")
  const {name, pattern, velocity} = note.dataset
  const length = note.closest(".event").dataset.length
  const part = parts[note.dataset.part]
  say(`${name} in ${part.name}, ${length} ticks${velocity === "100" ? "" : ` at ${velocity} percent`}.`)
  if (pattern === "1") return button($("offers"), "Write the pattern out here", () => change("Unfold"))
  button($("offers"), "Higher", () => move(1))
  button($("offers"), "Lower", () => move(-1))
  button($("offers"), "Rest", () => change("Rest"))
}

function offer() {
  const {text: words, place, repairs, bars} = facts.findings[0]
  const more = facts.total > 1 ? ` (and ${facts.total - 1} more)` : ""
  blame(place, plain(words) + more)
  for (const {title: name, key, change: repair} of repairs) button($("offers"), name, () => revise(place, key, repair))
  if (!bars) return
  const options = ready.ask("suggest", {source: text(), issue: 1})
  options.slice(0, 3).forEach((option, i) => {
    button($("offers"), `${option.part}: ${option.before} to ${option.after}`, () => {
      take(ready.ask("resolve", {source: text(), issue: 1, choice: i + 1}).source)
    })
  })
}

function refresh() {
  $("undo").disabled = !history.length
  $("reset").disabled = text() === original
  for (const node of all(document, "[data-save]")) node.disabled = node.dataset.save !== "staff" && !(facts?.total === 0)
  $("edit").href = "editor/" + address(title, text())
  for (const node of all($("tries"), "button")) node.disabled = !text().includes(node.dataset.from)
}

function remember() {
  if (history.at(-1) !== text()) history.push(text())
  if (history.length > 100) history.shift()
}

function set(source) {
  rows = source.replace(/\n$/, "").split("\n")
  if (rows.length === laid) fill()
  else lay()
}

function take(source, keep = true) {
  if (keep) remember()
  set(source)
  return review()
}

function typed({line, input, isBar}) {
  if (performance.now() - burst > 900) remember()
  burst = performance.now()
  rows[line - 1] = (isBar ? "| " : "") + input.value
  if (!isBar) readParts()
  paint(line)
  chosen = null
  if (ready) review()
}

function revise(place, key, edit, source = text(), keep = true) {
  try { return take(ready.ask("change", {source, line: place.line, column: place.column, key, change: edit}).source, keep) } catch (error) {
    if (!(error instanceof Refused)) throw error
    say(plain(error.message), true)
    return false
  }
}

const keyOf = place => Number(drawing.find(place)?.dataset.key)

function change(edit) {
  const place = chosen
  if (edit === "Unfold" || edit === "Rest") chosen = null
  revise(place, keyOf(place), edit)
}

function move(steps, source = text(), key = keyOf(chosen), name = chosen.name, keep = true) {
  const target = step(name) + steps
  let next
  try { next = ready.ask("change", {source, line: chosen.line, column: chosen.column, key, change: {Step: {steps}}}).source } catch (error) {
    say(plain(error.message), true)
    return false
  }
  const {body, findings} = attempt(next)
  if (body === null) {
    say(plain(findings[0].text), true)
    return false
  }
  chosen.name = "CDEFGAB"[target % 7] + Math.floor(target / 7)
  take(next, keep)
  audition()
  return true
}

function attempt(source) {
  const answer = ready.ask("review", {source, title: "", part: null})
  if (answer.body === null) ready.ask("review", {source: text(), title: "", part: null})
  return answer
}

function audition() {
  if (loop.playing || !facts?.body) return
  const note = drawing.find(chosen)
  if (!note) return
  ready.ask("audition", {part: Number(note.dataset.part), key: Number(note.dataset.key)})
  loop.once({samples: new Int16Array(ready.file().buffer), channels: 1, rate: facts.rate})
}

function choose(note) {
  const attack = drawing.attack(note)
  chosen = {line: Number(attack.dataset.line), column: Number(attack.dataset.column), name: attack.dataset.name}
  mark(true)
  if (!facts?.total) describe()
}

function perform() {
  const levels = facts.parts.map(() => 100)
  const {start} = ready.ask("play", {settings: {speed: 100, click: 0, levels}, start: 0, end: drawing.frames})
  const file = ready.file()
  return {file, sound: {samples: new Int16Array(file.buffer, start), channels: facts.stereo ? 2 : 1, rate: facts.rate}}
}

let waiting = 0
function later() {
  clearTimeout(waiting)
  waiting = setTimeout(() => { if (loop.playing && facts?.body) loop.change(perform().sound) }, 60)
}

function show() {
  if (!loop.playing) return
  if (drawing) {
    const now = loop.seen() * drawing.frames
    const {row, x} = drawing.at(now)
    $("head").style.transform = `translate(calc(${x}px * var(--s)), calc(${row} * var(--system)))`
    follow(x)
    light(now)
  }
  frame = requestAnimationFrame(show)
}

function light(now) {
  for (const event of drawing.events) {
    const on = now >= event.start && now < event.end
    if (on === !!event.on) continue
    event.on = on
    event.node.classList.toggle("sounding", on)
    word(event)?.classList.toggle("on", on)
  }
}

function follow(x) {
  if (roll.scrollWidth <= roll.clientWidth || document.activeElement?.closest(".roll input")) return
  const at = (x - 110) * Number(getComputedStyle(sheet).getPropertyValue("--s"))
  if (at < roll.scrollLeft || at > roll.scrollLeft + roll.clientWidth - 70) roll.scrollLeft = at - 30
}

function toggle() {
  if (loop.playing) return halt()
  loop.open()
  if (!facts?.body && !review()) return
  loop.play(perform().sound)
  $("play").dataset.on = ""
  $("play").querySelector("span").textContent = "Stop"
  $("head").hidden = false
  cancelAnimationFrame(frame)
  show()
}

function halt() {
  loop.stop()
  delete $("play").dataset.on
  $("play").querySelector("span").textContent = "Play"
  $("head").hidden = true
  if (drawing) light(-1)
}

function start(name, source) {
  const wasPlaying = !!loop.playing
  halt()
  title = name || "Shared score"
  chosen = null
  history = []
  rows = source.trimEnd().split("\n").map(row => row.trim())
  original = text()
  drawing = null
  paper.replaceChildren()
  lay()
  arrange()
  for (const node of all(document, "[data-tune]")) node.setAttribute("aria-pressed", node.textContent === name)
  const tries = Object.hasOwn(TRIES, name) ? TRIES[name] : []
  $("tries").replaceChildren()
  for (const [words, from, to] of tries) {
    button($("tries"), words, () => { chosen = null; take(text().replace(from, to)) }).dataset.from = from
  }
  $("tries").hidden = !tries.length
  if (review() && wasPlaying) toggle()
}

function save(kind) {
  const name = (title || "score").toLowerCase().replaceAll(" ", "-")
  let bytes = text()
  if (kind === "wav") bytes = perform().file
  else if (kind !== "staff") {
    ready.ask(...kind === "mid" ? ["midi"] : ["musicxml", {title, part: null}])
    bytes = ready.file()
  }
  const link = document.createElement("a")
  link.href = URL.createObjectURL(new Blob([bytes], {type: TYPES[kind]}))
  link.download = `${name}.${kind}`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

paper.addEventListener("pointerdown", event => {
  const note = event.target.closest(".note")
  if (!note || !facts?.body || event.button) return
  event.preventDefault()
  choose(note)
  audition()
  const {name} = chosen
  if (drawing.find(chosen).dataset.pattern === "1") return
  const [source, key, from, unit] = [text(), keyOf(chosen), event.clientY, 5 * Number(getComputedStyle(sheet).getPropertyValue("--s"))]
  let done = 0
  paper.setPointerCapture(event.pointerId)
  paper.onpointermove = ({clientY}) => {
    const wanted = Math.round((from - clientY) / unit)
    const back = Math.sign(done - wanted)
    for (let steps = wanted; steps !== done; steps += back) {
      if (move(steps, source, key, name, history.at(-1) !== source)) done = steps
      if (steps === done) return
    }
  }
  paper.onpointerup = paper.onpointercancel = () => { paper.onpointermove = null }
})

paper.addEventListener("focusin", event => {
  const note = event.target.closest(".note")
  if (note && note.getAttribute("aria-pressed") !== "true" && facts?.body) choose(note)
})

paper.addEventListener("keydown", event => {
  if (!chosen || !facts?.body || event.ctrlKey || event.metaKey || event.altKey) return
  const i = drawing.notes.indexOf(drawing.find(chosen))
  const isPattern = drawing.notes[i]?.dataset.pattern === "1"
  const act = {
    ArrowRight: () => choose(drawing.notes[(i + 1) % drawing.notes.length]),
    ArrowLeft: () => choose(drawing.notes.at(i - 1)),
    ArrowUp: () => isPattern || move(event.shiftKey ? 7 : 1),
    ArrowDown: () => isPattern || move(event.shiftKey ? -7 : -1),
    Delete: () => isPattern || change("Rest"),
  }[event.key]
  if (!act) return
  event.preventDefault()
  act()
})

addEventListener("keydown", event => {
  const {target, key} = event
  if (key === " " && !target.closest("input, button, a, pre")) {
    event.preventDefault()
    $("play").click()
  }
  if (key.toLowerCase() === "z" && (event.ctrlKey || event.metaKey) && !target.closest("input") && history.length) {
    event.preventDefault()
    $("undo").click()
  }
})

$("undo").onclick = () => {
  chosen = null
  burst = -Infinity
  take(history.pop(), false)
}
$("reset").onclick = () => {
  chosen = null
  take(original)
}
$("link").onclick = async () => {
  const link = location.href.split("#")[0] + address(title, text())
  try {
    await navigator.clipboard.writeText(link)
    say("Link copied. It holds the whole score.")
  } catch {
    window.history.replaceState(null, "", address(title, text()))
    say("The address of this page now holds the whole score.")
  }
}
for (const node of all(document, "[data-save]")) node.onclick = () => save(node.dataset.save)
for (const node of all(document, "[data-tune]")) node.onclick = async () => {
  const reply = await fetch(new URL(`tunes/${node.dataset.tune}.staff`, import.meta.url))
  if (reply.ok) start(node.textContent, await reply.text())
}
$("play").onclick = async () => {
  loop.open()
  await opened
  toggle()
}

async function begin() {
  const nodes = all(document, ".loom .field").map(adopt).sort((a, b) => a.line - b.line)
  const typedEarly = nodes.map(({input, isBar}) => (isBar ? "| " : "") + input.value).join("\n") + "\n"
  ready = await engine
  const link = sent()
  if (link?.text) return start(link.name, link.text)
  const written = nodes.map(({input, isBar}) => (isBar ? "| " : "") + input.defaultValue).join("\n") + "\n"
  start(title, written)
  if (typedEarly !== written) take(typedEarly)
}
addEventListener("hashchange", () => {
  const link = sent()
  if (link?.text && ready) start(link.name, link.text)
})

const opened = begin()
opened.catch(error => say("Soundloom did not start: " + error.message, true))
