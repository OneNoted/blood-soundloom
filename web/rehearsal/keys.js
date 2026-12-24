let keys = []

function paintKeys() {
  const chosen = keys.find(({tonic}) => tonic === $("targetKey").value)
  if (!chosen) return
  const current = keys[0].tonic
  $("applyKey").disabled = chosen.reason !== null || chosen.tonic === current
  $("keyStatus").textContent = chosen.reason ?? (chosen.tonic === current ? "Current key" : current + " → " + chosen.tonic + " · shifts in semitones")
  $("keyStatus").classList.toggle("error", chosen.reason !== null)
  $("keyRows").replaceChildren()
  for (const {part, allowed, played, shift, moved} of chosen.parts) {
    const row = make($("keyRows"), "tr")
    row.title = part + " · allowed " + allowed.low + " to " + allowed.high
    make(row, "td", "", part).title = row.title
    make(row, "td", "", played ? played.low + "–" + played.high : "Rest")
    make(row, "td", "", shift ? (shift > 0 ? "+" : "") + shift : "·")
    make(row, "td", "", moved ? moved.low + "–" + moved.high : "·")
  }
}

function keep(select, options) {
  const before = select.value
  select.replaceChildren(...options)
  if (options.some(option => option.value === before)) select.value = before
}

function refreshKeys() {
  if (!reviewed()) return
  try {
    keys = engine.ask("keys", {policy: $("keyPolicy").value})
    keep($("octavePart"), score.parts.map(({name}) => new Option(name, name)))
    keep($("targetKey"), keys.map(({tonic, mode, reason}) => new Option(tonic + " " + mode + (reason === null ? "" : " ×"), tonic)))
    paintKeys()
  } catch (error) { $("keyStatus").textContent = error.message }
}

$("keyOptions").ontoggle = () => { if ($("keyOptions").open) refreshKeys() }
$("keyPolicy").onchange = refreshKeys
$("targetKey").onchange = paintKeys
$("applyKey").onclick = () => revise("rekey", {tonic: $("targetKey").value, policy: $("keyPolicy").value})
for (const button of all($("keyOptions"), "[data-octave]")) {
  button.onclick = () => revise("register", {part: $("octavePart").value, octaves: Number(button.dataset.octave)})
}
