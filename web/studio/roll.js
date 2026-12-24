let rollBase = 48
let gesture = null

const rollCell = (key, index) => $("key-" + key + "-" + index)

function openRoll() {
  rollBase = Math.max(12, Math.min(84, (note().key ?? lane().root) - 11))
  $("roll").hidden = false
  $("steps").hidden = true
  $("switch").textContent = "Grid"
  renderRoll()
}

function closeRoll() {
  $("roll").hidden = true
  $("steps").hidden = false
  $("switch").textContent = "Piano roll"
}

function rollRow(root, key, name) {
  const black = name.includes("♯")
  button(root, name, () => audition(row, key), "Listen to " + name).className = black ? "black" : "white"
  for (let index = 0; index < 16; index++) {
    const pad = make(root, "button", "key" + (black ? " sharp" : "") + (index % 4 === 0 ? " barline" : ""))
    pad.dataset.key = key
    pad.dataset.index = index
    pad.id = "key-" + key + "-" + index
    pad.tabIndex = -1
    pad.setAttribute("aria-label", name + ", step " + (index + 1))
  }
}

function renderRoll() {
  const root = $("keys")
  const names = kit() ? drums : pitches
  $("lower").disabled = kit() || rollBase === 12
  $("higher").disabled = kit() || rollBase === 84
  $("rollLane").value = row
  root.replaceChildren()
  make(root, "strong", "", letter(pattern))
  for (let i = 0; i < 16; i++) make(root, "span", "", two(i + 1)).id = "rollTick" + i
  const keys = kit() ? Object.keys(drums).map(Number).reverse() : Array.from({length: 24}, (_, i) => rollBase + 23 - i)
  for (const key of keys) rollRow(root, key, names[key])
  const unseen = new Set()
  for (let index = 0; index < 16; index++) {
    const {key, velocity, hits, sounding} = stepOf(pattern, row, index)
    if (key === null) continue
    if (!rollCell(key, index)) unseen.add(names[key])
    for (let i = 0; i < sounding; i++) {
      const tile = rollCell(key, index + i)
      if (!tile) continue
      tile.classList.add(i ? "tail" : "onset")
      tile.dataset.from = index
      tile.style.setProperty("--vel", velocity + "%")
      if (!i && hits > 1) tile.textContent = "×" + hits
      if (!i && index === step) tile.classList.add("focused")
    }
  }
  $("offscreen").textContent = unseen.size ? "Outside view: " + [...unseen].join(", ") : ""
}

function startGesture(root, e) {
  const pad = e.target.closest(".key")
  if (!pad || e.button !== 0) return
  e.preventDefault()
  const start = Number(pad.dataset.index)
  const from = pad.dataset.from === undefined ? null : Number(pad.dataset.from)
  gesture = {start, end: start, key: Number(pad.dataset.key), from, move: e.shiftKey, id: e.pointerId}
  if (e.isTrusted) root.setPointerCapture(e.pointerId)
  pad.classList.add("draft")
}

function continueGesture(root, e) {
  if (gesture?.id !== e.pointerId) return
  const next = document.elementFromPoint(e.clientX, e.clientY)?.closest(".key")
  if (!next) return
  gesture.end = Number(next.dataset.index)
  if (gesture.move) gesture.key = Number(next.dataset.key)
  for (const node of all(root, ".draft")) node.classList.remove("draft")
  if (gesture.move) return next.classList.add("draft")
  for (let i = Math.min(gesture.start, gesture.end); i <= Math.max(gesture.start, gesture.end); i++) {
    rollCell(gesture.key, i)?.classList.add("draft")
  }
}

function endGesture(e) {
  if (gesture?.id !== e.pointerId) return
  const {start, end, key, from, move} = gesture
  gesture = null
  if (move && from !== null) {
    step = end
    edit("Move", {cell: {pattern, lane: row, step: from}, to: end, key})
  } else if (start === end && from !== null) {
    step = from
    changeNote({key: null})
  } else {
    step = Math.min(start, end)
    edit("Draw", {cell: {pattern, lane: row, step}, steps: Math.abs(start - end) + 1, key})
    if (!source) audition(row, key)
  }
}

function bindRoll() {
  $("switch").onclick = () => $("roll").hidden ? openRoll() : closeRoll()
  $("lower").onclick = () => { rollBase = Math.max(12, rollBase - 12); renderRoll() }
  $("higher").onclick = () => { rollBase = Math.min(84, rollBase + 12); renderRoll() }
  choices($("rollLane"), Object.fromEntries(palette.map((_, i) => [i, "Lane " + (i + 1)])))
  $("rollLane").onchange = () => { row = number("rollLane"); refresh(false); openRoll() }
  const root = $("keys")
  root.onpointerdown = e => startGesture(root, e)
  root.onpointermove = e => continueGesture(root, e)
  root.onpointercancel = () => { gesture = null; renderRoll() }
  root.onpointerup = endGesture
}
