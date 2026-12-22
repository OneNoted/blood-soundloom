let options = [], loadNumber = 0
function paintKeys() {
  const target = $("targetKey").value
  const lines = options.filter(line=>line.target===target)
  if (!lines.length) return
  const summary = lines[0]
  $("applyKey").disabled = !!summary.reason || target===summary.source
  $("keyStatus").textContent = summary.reason || (target===summary.source ? "Current key" : summary.source+" → "+target+" · shifts in semitones")
  $("keyStatus").classList.toggle("error",!!summary.reason)
  $("keyRows").replaceChildren()
  for (const line of lines) {
    const row = make($("keyRows"),"tr")
    row.title = line.part+" · allowed "+line.lower+" to "+line.upper
    const name = make(row,"td",line.part)
    name.title = row.title
    make(row,"td",line.played_low ? line.played_low+"–"+line.played_high : "Rest")
    make(row,"td",line.shift ? (Number(line.shift)>0?"+":"")+line.shift : "·")
    make(row,"td",line.new_low ? line.new_low+"–"+line.new_high : "·")
  }
}
async function refreshKeys() {
  if (!reviewed) return
  const id = ++loadNumber
  const stamp = revision
  const policy = $("keyPolicy").value
  $("targetKey").disabled = $("applyKey").disabled = true
  $("keyStatus").textContent = "Checking ranges…"
  $("keyRows").replaceChildren()
  try {
    const response = await request("/keys",{source:written(),policy})
    const rows = await response.json()
    if (id!==loadNumber || stamp!==revision) return
    const current = $("targetKey").value
    const part = $("octavePart").value
    const names = new Set(rows.map(r=>r.part))
    const targets = new Set(rows.map(r=>r.target))
    options = rows
    $("octavePart").replaceChildren(...Array.from(names,n=>new Option(n,n)))
    if (names.has(part)) $("octavePart").value = part
    $("targetKey").replaceChildren(...Array.from(targets,t=>{
      const row = rows.find(r=>r.target===t)
      return new Option(t+" "+row.mode+(row.reason?" ×":""),t)
    }))
    if (targets.has(current)) $("targetKey").value = current
    $("targetKey").disabled = false
    paintKeys()
  } catch(e) {
    if (id===loadNumber && stamp===revision) $("keyStatus").textContent = e.message
  }
}
$("keyOptions").ontoggle = ()=>{ if ($("keyOptions").open) refreshKeys() }
$("keyPolicy").onchange = refreshKeys
$("targetKey").onchange = paintKeys
$("applyKey").onclick = ()=>review("/rekey",{tonic:$("targetKey").value,policy:$("keyPolicy").value})
for (const node of all($("keyOptions"),"[data-octave]")) {
  node.onclick = ()=>review("/register",{line:$("octavePart").value,octaves:node.dataset.octave})
}
