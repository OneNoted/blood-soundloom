const fields = {row: "track", asset: "source", at: "at", trim: "start", stop: "end", gain: "gain", attack: "fade_in", release: "fade_out"}

function options(id, labels, value = 0) {
  $(id).replaceChildren(...labels.map((label, i) => new Option(label, i)))
  $(id).value = labels[value] === undefined ? 0 : value
}

function showPoint(j) {
  const point = session.tracks[number("lane")].ride[j]
  $("erase").disabled = !point
  $("level").value = point?.level ?? 100
  $("pan").value = point?.pan ?? 50
}

function showLane(point = 0) {
  options("point", session.tracks[number("lane")].ride.map(known => known.at), point)
  showPoint(number("point"))
}

function selectClip(i, focusLane = true) {
  selected = i
  $("index").value = i
  const clip = session.clips[i]
  for (const [id, field] of Object.entries(fields)) $(id).value = clip[field]
  if (focusLane) {
    $("lane").value = clip.track
    showLane()
  }
  for (const node of all(document, ".clip")) node.setAttribute("aria-pressed", Number(node.dataset.index) === i)
}

function refresh() {
  const {clips, length, markers, ruler, sources} = session
  cursor = Math.min(cursor, length)
  $("name").textContent = title
  $("summary").textContent = clips.length + " clips  ·  " + timeText(length)
  $("master").value = session.master
  $("length").value = length
  $("end").value = Math.min(number("end") || length, length)
  if (number("first") >= number("end")) $("first").value = 0
  $("undo").disabled = !session.undo
  $("redo").disabled = !session.redo
  $("meter").textContent = "Ready"
  $("meter").classList.remove("error")
  $("bar").value = ruler.beats * 24
  options("index", clips.map((clip, i) => i + 1 + " · " + sources[clip.source].name))
  options("marker", markers.map(({label, frame}) => label + " · " + frame), number("marker"))
  $("jump").disabled = $("move").disabled = !markers.length
  selectClip(Math.min(selected, clips.length - 1), false)
  showLane(number("point"))
  drawBoard()
}

function change(ask, asked, message) {
  halt(true)
  const clips = session.clips.length
  try {
    session = engine.ask(ask, asked)
  } catch (error) {
    refresh()
    report(error.message, true)
    return false
  }
  unsaved = true
  if (session.clips.length > clips) selected = session.clips.length - 1
  refresh()
  selectClip(selected)
  report(message)
  return true
}

const edit = (name, asked) => change("edit", {edit: {[name]: asked}}, "Edited. Save SLX to keep the arrangement and its audio.")

function load(bytes, name) {
  const opened = engine.ask("open", {}, bytes)
  if (session) halt()
  session = opened
  title = name
  unsaved = false
  selected = cursor = 0
  $("range").value = "all"
  $("first").value = 0
  $("end").value = songEnd()
  const tracks = session.tracks.map(track => track.name)
  options("stem", ["Full mix", ...tracks])
  options("row", tracks)
  options("lane", tracks)
  options("asset", session.sources.map(source => source.name))
  refresh()
  selectClip(0)
}

function editedClip() { return Object.fromEntries(Object.entries(fields).map(([id, field]) => [field, number(id)])) }

function addClip() {
  const source = number("asset")
  edit("AddClip", {to: {track: number("row"), source, at: cursor, start: 0, end: session.sources[source].frames, gain: 100, fade_in: 0, fade_out: 0}})
}

function useRange(id) {
  if (id === "first" || id === "end") $("range").value = "part"
  const [first, end] = bounds()
  if (![first, end].every(Number.isSafeInteger) || first < 0 || first >= end || end > songEnd()) {
    $("first").value = 0
    $("end").value = songEnd()
    report("Selection reset. Choose a start and end inside the song.", true)
  }
  seek(bounds()[0])
  drawBoard()
}

$("file").onchange = async event => {
  const file = event.target.files[0]
  if (!file) return
  if (unsaved && !confirm("Discard unsaved edits and open a different session?")) return
  try {
    load(new Uint8Array(await file.arrayBuffer()), file.name.replace(/\.slx$/i, ""))
    report("Session opened.")
  } catch (error) { report(error.message, true) }
  event.target.value = ""
}
$("index").onchange = () => selectClip(number("index"))
$("details").onsubmit = event => { event.preventDefault(); edit("SetClip", {clip: selected, to: editedClip()}) }
$("asset").onchange = () => { $("trim").value = 0; $("stop").value = session.sources[number("asset")].frames }
$("add").onclick = addClip
$("copy").onclick = () => edit("Duplicate", {clip: selected, track: session.clips[selected].track, at: clipEnd(session.clips[selected])})
$("delete").onclick = () => edit("Remove", {clip: selected})
$("split").onclick = () => edit("Split", {clip: selected, at: cursor})
$("undo").onclick = () => change("undo", {}, "Edit restored.")
$("redo").onclick = () => change("redo", {}, "Edit restored.")
$("master").onchange = () => edit("SetMaster", {level: number("master")})
$("length").onchange = () => edit("Resize", {frames: number("length")})
$("marker").onchange = $("jump").onclick = () => seek(session.markers[number("marker")].frame)
$("move").onclick = () => edit("MoveMarker", {marker: number("marker"), at: cursor})
$("lane").onchange = () => showLane()
$("point").onchange = () => {
  showPoint(number("point"))
  seek(session.tracks[number("lane")].ride[number("point")].at)
}
$("ride").onsubmit = event => {
  event.preventDefault()
  const lane = number("lane"), at = cursor
  if (!edit("SetPoint", {track: lane, at, level: number("level"), pan: number("pan")})) return
  $("lane").value = lane
  showLane(session.tracks[lane].ride.findIndex(point => point.at === at))
}
$("erase").onclick = () => edit("RemovePoint", {track: number("lane"), point: number("point")})
$("focus").onclick = () => {
  const clip = session.clips[selected]
  $("first").value = clip.at
  $("end").value = clipEnd(clip)
  $("range").value = "part"
  seek(clip.at)
  drawBoard()
}
for (const id of ["range", "first", "end", "stem"]) $(id).onchange = () => useRange(id)
$("zoom").oninput = drawBoard
window.addEventListener("resize", () => { if (session) drawBoard() })
window.addEventListener("beforeunload", event => {
  if (unsaved) { event.preventDefault(); event.returnValue = true }
})
window.addEventListener("keydown", event => {
  if (/INPUT|SELECT|TEXTAREA/.test(event.target.tagName)) return
  const key = event.key.toLowerCase()
  if (key === " " && (event.target.tagName !== "BUTTON" || event.target.classList.contains("clip"))) $("play").click()
  else if (key === "home") $("home").click()
  else if (key === "z" && (event.ctrlKey || event.metaKey)) $(event.shiftKey ? "redo" : "undo").click()
  else if (key === "delete") $("delete").click()
  else return
  event.preventDefault()
})
safe(() => load(unpacked($("project").textContent), $("name").textContent))
