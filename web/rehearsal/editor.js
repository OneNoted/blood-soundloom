const isPlayer = document.body.dataset.mode === "player"
const pristine = document.documentElement.outerHTML
const source = $("source")
const undoStack = [], redoStack = []
const historyLimit = 32
const largest = 1048576
const starter = "tempo 108\nrate 24000\nkey C major\nmeter 4/4\n\npart Tune mono C4 C6 sine 30\n| C4 D4 E4 G4\n| F4 E4 D4 C4\n"
let title = "Study", selected = null, pending, baseline = "", checked = null, settled = "", isDraft = false, typed = false
const written = () => source.value
const reviewed = () => checked !== null && checked === written()

function editorVisible(visible) {
  document.body.classList.toggle("hide-editor", !visible)
  $("editToggle").setAttribute("aria-pressed", visible)
}

function updateButtons() {
  const valid = reviewed()
  for (const id of ["play", "back", "loop", "whole", "first", "last", "reset"]) $(id).disabled = !valid
  for (const id of ["wav", "print", "midi", "musicxml", "playerFile"]) $(id).disabled = !valid || isDraft
  $("controls").inert = !valid
  $("keyPanel").hidden = !valid || isDraft
  $("paper").classList.toggle("stale", !valid && !!score)
  $("paper").classList.toggle("waiting", !score)
  $("paper").inert = !valid
  $("visible").disabled = !valid && !$("visible").value
  $("undo").disabled = !undoStack.length
  $("redo").disabled = !redoStack.length
}

function lineNumbers() {
  $("numbers").textContent = written().split("\n").map((_, i) => i + 1).join("\n")
  $("numbers").scrollTop = source.scrollTop
}

function clearSelection() {
  selected = null
  selectedNote?.classList.remove("chosen")
  $("selection").hidden = $("unfold").hidden = true
  $("selectionHint").hidden = false
  $("where").textContent = "Click a note"
  $("numbers").classList.remove("located")
}

function selectText(line, column, focus = false) {
  const rows = written().split("\n")
  const index = Math.min(rows.length - 1, Math.max(0, line - 1))
  const row = rows[index]
  const offset = new TextDecoder().decode(new TextEncoder().encode(row).slice(0, column - 1)).length
  const start = rows.slice(0, index).reduce((sum, text) => sum + text.length + 1, 0) + offset
  if (focus) source.focus({preventScroll: true})
  $("numbers").classList.add("located")
  $("numbers").style.setProperty("--pos", index * 20 + "px")
  source.setSelectionRange(start, start + row.slice(offset).split(" ")[0].length)
  source.scrollTop = Math.max(0, index * 20 - source.clientHeight / 2)
  if (focus) source.scrollIntoView({block: "nearest"})
  source.scrollLeft = Math.max(0, offset * 8 - 80)
  $("numbers").scrollTop = source.scrollTop
}

function offers(action, {key}, {held, connect}) {
  if (action === "tie") return connect === "1" && !held
  if (action === "detach") return held
  if (action === "divide") return !!key
  if (held) return action === "duration"
  return !!key || ["duration", "split", "pitch", "add"].includes(action)
}

function inspectNote(node) {
  const {dataset} = node
  const event = node.closest(".event").dataset
  const line = Number(dataset.line || event.restLine)
  const column = Number(dataset.column || event.restColumn)
  if (!line || isPlayer) return
  const held = event.held === "1"
  const pattern = dataset.pattern === "1"
  editorVisible(true)
  selected = {line, column, key: Number(dataset.key) || null}
  selectedNote?.classList.remove("chosen")
  selectedNote = node
  node.classList.add("chosen")
  selectText(line, column)
  $("pitch").value = dataset.name || ""
  $("duration").value = event.length
  $("velocity").value = dataset.velocity || 100
  for (const button of all($("selection"), "[data-edit]")) button.hidden = !offers(button.dataset.edit, dataset, {held, connect: event.connect})
  $("locateAttack").hidden = !held
  $("locateAttack").onclick = () => {
    const attack = all($("paper"), ".note").find(note => note.dataset.part === dataset.part && note.dataset.note === dataset.note)
    if (!attack) return
    attack.scrollIntoView({block: "center", inline: "center"})
    chooseNote(attack)
  }
  $("velocity").closest(".inline").hidden = held || !dataset.key
  $("pitch").closest(".inline").hidden = held
  $("where").textContent = (held ? "Held " : "") + (dataset.name || "Rest") + " · L" + line + " / " + column
  $("selectionHint").hidden = true
  $("selection").hidden = pattern
  $("unfold").hidden = !pattern
  $("editor").scrollTop = 0
}
onNote = inspectNote

function diagnostic(text, error = false) {
  $("diagnosis").textContent = text
  $("diagnosis").classList.toggle("error", error)
}

function remember(text) {
  if (undoStack.at(-1) !== text) undoStack.push(text)
  if (undoStack.length > historyLimit) undoStack.shift()
  redoStack.length = 0
}

function showFindings({findings, total}) {
  diagnostic(total + " issue" + (total === 1 ? "" : "s") + " · select a message to locate it", true)
  for (const [i, {text, place, bars, repairs}] of findings.entries()) {
    const issue = make($("problems"), "section", "issue")
    make(issue, "button", "jump", text).onclick = () => selectText(place.line, place.column, true)
    for (const {title: offer, key, change} of repairs) {
      make(issue, "button", "fix", offer).onclick = () => revise("change", {line: place.line, column: place.column, key, change})
    }
    if (bars) workshopControls(issue, i + 1, place, bars)
  }
  if (total > findings.length) make($("problems"), "p", "", "Showing the first " + findings.length + " of " + total + " diagnostics.")
  editorVisible(true)
  $("editor").scrollTop = $("diagnosis").offsetTop - 100
}

function showScore(facts, reset, anchor) {
  const before = {parts: score?.parts ?? [], first: number("first"), last: number("last"), cursor, bars: measures?.length}
  $("paper").innerHTML = facts.body
  mount(facts, $("visible").value)
  const view = $("visible").value
  $("visible").replaceChildren(new Option("All parts", ""), ...facts.parts.map(name => new Option(name, name)))
  $("visible").value = view
  if (!reset && before.bars) {
    for (const part of score.parts) Object.assign(part, before.parts.find(known => known.name === part.name))
    if (before.first !== 0 || before.last !== before.bars - 1) {
      $("first").value = Math.min(before.first, measures.length - 1)
      $("last").value = Math.min(before.last, measures.length - 1)
    }
    cursor = Math.min(before.cursor, measures.at(-1).end - 1)
    mixer()
  }
  for (const rest of all($("paper"), ".event:not([data-rest-line='0']) .rest")) {
    rest.onclick = () => {
      stop()
      cursor = Number(rest.closest(".event").dataset.start)
      show(cursor)
      inspectNote(rest)
    }
  }
  if (anchor) {
    const notes = markLocation(anchor).filter(node => node.classList.contains("note"))
    const target = notes.find(note => Number(note.dataset.key) === anchor.key) ?? notes[0]
    if (target) inspectNote(target)
  }
}

function check(reset = false, anchor = null) {
  clearTimeout(pending)
  stop()
  typed = false
  settled = written()
  clearSelection()
  $("problems").replaceChildren()
  try {
    const facts = engine.ask("review", {source: written(), title, part: $("visible").value || null})
    isDraft = facts.total > 0
    if (facts.body !== null) {
      showScore(facts, reset, anchor)
      checked = written()
      if (!isDraft && $("keyOptions").open) refreshKeys()
      diagnostic("Checked · " + measures.length + " bars · " + score.parts.length + " parts")
      if (reset && innerWidth <= 1120) editorVisible(false)
    } else checked = null
    if (isDraft) showFindings(facts)
  } catch (error) {
    checked = null
    diagnostic(error.message, true)
    if (error.line) selectText(error.line, 1)
    editorVisible(true)
  }
  updateButtons()
}

function revise(ask, fields) {
  const text = written()
  try {
    const next = engine.ask(ask, {source: text, ...fields}).source
    if (next === text) return
    remember(text)
    source.value = next
    lineNumbers()
  } catch (error) {
    diagnostic(error.message, true)
    return $("diagnosis").scrollIntoView({block: "nearest"})
  }
  check(false, ask === "change" ? fields : null)
}

function restore(from, to) {
  if (!from.length) return
  to.push(written())
  source.value = from.pop()
  lineNumbers()
  check()
}

function accept(text, name) {
  if (baseline !== written() && !confirm("Replace unsaved score edits?")) return false
  title = name
  if (score) document.title = name
  baseline = source.value = text
  undoStack.length = redoStack.length = 0
  $("visible").replaceChildren(new Option("All parts", ""))
  source.scrollTop = 0
  lineNumbers()
  if (!isPlayer) message("Choose a printed note or edit the score text.")
  check(true)
  return true
}

function changeOf(action, value) {
  const ticks = Number(value)
  return {
    pitch: {Pitch: {to: value}}, add: {Add: {pitch: value}}, shift: {Shift: {semitones: ticks}}, split: {Split: {ticks}},
    divide: {Divide: {ticks}}, duration: {Duration: {ticks}}, velocity: {Velocity: {percent: ticks}},
    borrow: "Borrow", remove: "Remove", rest: "Rest", unfold: "Unfold", tie: "Tie", detach: "Detach",
  }[action]
}

function encoded(text) {
  return btoa(Array.from(new TextEncoder().encode(text), byte => String.fromCharCode(byte)).join(""))
}

function playerPage() {
  const page = new DOMParser().parseFromString(pristine, "text/html")
  page.title = page.querySelector("#paper h1").textContent = title
  page.body.dataset.mode = "player"
  page.body.dataset.part = $("visible").value
  page.getElementById("project").textContent = encoded(written())
  for (const node of all(page, ".example")) node.remove()
  return "<!doctype html>\n" + page.documentElement.outerHTML
}

source.oninput = () => {
  if (!typed) remember(settled)
  typed = true
  stop()
  clearSelection()
  lineNumbers()
  $("problems").replaceChildren()
  diagnostic("Draft changed")
  updateButtons()
  clearTimeout(pending)
  pending = setTimeout(check, 300)
}
source.onscroll = () => { $("numbers").scrollTop = source.scrollTop }
$("editToggle").onclick = () => editorVisible(document.body.classList.contains("hide-editor"))
$("check").onclick = () => check()
$("visible").onchange = () => check(true)
$("voice").onclick = () => revise("voice", {})
$("undo").onclick = () => restore(undoStack, redoStack)
$("redo").onclick = () => restore(redoStack, undoStack)
$("blank").onclick = () => { if (accept(starter, "Study")) $("library").selectedIndex = -1 }
$("open").onchange = async event => {
  const file = event.target.files[0]
  if (!file) return
  if (file.size > 16 * largest) return diagnostic("Open up to 16 MiB", true)
  try {
    const bytes = new Uint8Array(await file.arrayBuffer())
    const text = /\.(musicxml|xml)$/i.test(file.name) ? engine.ask("import", {}, bytes).source : new TextDecoder("utf-8", {fatal: true}).decode(bytes)
    if (accept(text, file.name.replace(/\.(staff|choir|musicxml|xml|txt)$/i, ""))) $("library").selectedIndex = -1
  } catch (error) { diagnostic(error.message, true) }
  event.target.value = ""
}
$("save").onclick = () => {
  download(written(), title + (written().includes("| *") ? ".choir" : ".staff"), "text/plain")
  baseline = written()
}
$("midi").onclick = () => safely(() => {
  engine.ask("midi")
  download(engine.file(), title + ".mid", "audio/midi")
})
$("musicxml").onclick = () => safely(() => {
  const part = $("visible").value
  engine.ask("musicxml", {title, part: part || null})
  download(engine.file(), title + (part ? "-" + part : "") + ".musicxml", "application/vnd.recordare.musicxml+xml")
})
$("playerFile").onclick = () => download(playerPage(), title + ".html", "text/html")
for (const button of all($("editor"), "[data-edit]")) {
  button.onclick = () => {
    if (!selected) return
    const {edit, field, value} = button.dataset
    revise("change", {...selected, change: changeOf(edit, field ? $(field).value : value)})
  }
}
window.addEventListener("keydown", event => {
  if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z") return
  event.preventDefault()
  $(event.shiftKey ? "redo" : "undo").click()
})
window.addEventListener("beforeunload", event => {
  if (baseline !== written()) { event.preventDefault(); event.returnValue = true }
})
