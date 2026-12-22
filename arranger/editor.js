let unsaved = false
const back = [], forward = []
const fields = ["row","asset","at","trim","stop","gain","attack","release"]
const messages = {
  splitClip:"Split inside a clip, outside its fades.",
  removeClip:"Keep at least one clip.",
  deleteRide:"Erase the origin after all other points.",
  resizeMix:"Length must include every clip and marker.",
  moveMarker:"Choose a position before the end."
}
function options(id,labels,value=0) {
  $(id).replaceChildren(...labels.map((label,i)=>new Option(label,i)))
  $(id).value = labels[value] === undefined ? 0 : value
}
function showPoint(j) {
  const point = session.points(number("lane"))[j]
  $("erase").disabled = !point
  if (point) {
    $("level").value = point[1]
    $("pan").value = point[2]
  } else {
    $("level").value = 100
    $("pan").value = 50
  }
}
function showLane(point=0) {
  options("point",session.points(number("lane")).map(p=>p[0]),point)
  showPoint(number("point"))
}
function selectClip(i,focusLane=true) {
  selected = i
  $("index").value = i
  const values = session.clip(i)
  fields.forEach((id,j)=>$(id).value=values[j])
  if (focusLane) {
    $("lane").value = values[0]
    showLane()
  }
  document.querySelectorAll(".clip").forEach(node=>node.setAttribute("aria-pressed",Number(node.dataset.index)===i))
}
function refresh() {
  const count = session.get(7)
  const length = songEnd()
  cursor = Math.min(cursor,length)
  $("name").textContent = session.title
  $("summary").textContent = count+" clips  ·  "+timeText(length)
  $("master").value = session.get(3)
  $("length").value = length
  $("end").value = Math.min(number("end")||length,length)
  if (number("first")>=number("end")) $("first").value = 0
  $("undo").disabled = !back.length
  $("redo").disabled = !forward.length
  $("meter").textContent = "Ready"
  $("meter").classList.remove("error")
  $("bar").value = session.get(2)*24
  options("index",list(count,i=>(i+1)+" · "+session.sources[session.clip(i)[1]].name))
  options("marker",session.cues.map((label,i)=>label+" · "+session.cue(i)),number("marker"))
  $("jump").disabled = $("move").disabled = !session.cues.length
  selectClip(Math.min(selected,count-1),false)
  showLane(number("point"))
  drawBoard()
}
function snapshot() {
  return {state:session.state.slice(),selected}
}
function edit(fn,...args) {
  halt(true)
  const previous = snapshot()
  if (args.some(n=>!Number.isSafeInteger(n)||n<0) || !session.call(fn,...args) || songEnd()>maxFrames) {
    session.state.set(previous.state)
    refresh()
    report(messages[fn] || "Check positions, source trims, fades and the four-minute limit.",true)
    return false
  }
  if (back.length===32) back.shift()
  unsaved = true
  back.push(previous)
  forward.length = 0
  if (previous.state[7]<session.state[7]) selected = session.get(7)-1
  refresh()
  if (["duplicateClip","editClip","dragClip","splitClip","removeClip"].includes(fn)) selectClip(selected)
  report("Edited. Save SLX to keep the arrangement and its audio.")
  return true
}
function restore(from,to) {
  if (!from.length) return
  halt(true)
  unsaved = true
  to.push(snapshot())
  const previous = from.pop()
  session.state.set(previous.state)
  selected = previous.selected
  refresh()
  selectClip(selected)
  report("Edit restored.")
}
function load(bytes,title) {
  const next = openSession(bytes,title)
  if (session) halt()
  session = next
  unsaved = false
  selected = cursor = back.length = forward.length = 0
  $("range").value = "all"
  $("first").value = 0
  $("end").value = songEnd()
  options("stem",["Full mix",...session.tracks])
  options("row",session.tracks)
  options("lane",session.tracks)
  options("asset",session.sources.map(s=>s.name))
  refresh()
  selectClip(0)
}
$("file").onchange = async event => {
  const file = event.target.files[0]
  if (!file) return
  event.target.value = ""
  if (file.size>maxBytes) return report("Session exceeds the source limit.",true)
  if (unsaved && !confirm("Discard unsaved edits and open a different session?")) return
  try {
    const bytes = new Uint8Array(await file.arrayBuffer())
    load(bytes,file.name.replace(/\.slx$/i,""))
    report("Session opened.")
  } catch (e) { report(e.message,true) }
}
$("index").onchange = () => selectClip(number("index"))
$("details").onsubmit = e => {
  e.preventDefault()
  edit("editClip",selected,...fields.map(number))
}
$("asset").onchange = () => {
  $("trim").value = 0
  $("stop").value = session.duration(number("asset"))
}
$("add").onclick = () => {
  const asset = number("asset")
  edit("editClip",session.get(7),number("row"),asset,cursor,0,session.duration(asset),100,0,0)
}
$("copy").onclick = () => {
  const [track,,at,start,end] = session.clip(selected)
  edit("duplicateClip",selected,track,at+end-start)
}
$("delete").onclick = () => edit("removeClip",selected)
$("split").onclick = () => edit("splitClip",selected,cursor)
$("undo").onclick = () => restore(back,forward)
$("redo").onclick = () => restore(forward,back)
$("master").onchange = () => edit("mixMaster",number("master"))
$("length").onchange = () => edit("resizeMix",number("length"))
$("marker").onchange = $("jump").onclick = () => seek(session.cue(number("marker")))
$("move").onclick = () => edit("moveMarker",number("marker"),cursor)
$("lane").onchange = () => showLane()
$("point").onchange = () => {
  showPoint(number("point"))
  seek(session.points(number("lane"))[number("point")][0])
}
$("ride").onsubmit = e => {
  e.preventDefault()
  const lane = number("lane"), at = cursor
  if (edit("setRide",lane,at,number("level"),number("pan"))) {
    showLane(session.points(lane).findIndex(p=>p[0]===at))
  }
}
$("erase").onclick = () => edit("deleteRide",number("lane"),number("point"))
$("focus").onclick = () => {
  const [,,at,start,end] = session.clip(selected)
  $("first").value = at
  $("end").value = at+end-start
  $("range").value = "part"
  seek(at)
  drawBoard()
}
for (const id of ["range","first","end","stem"]) {
  $(id).onchange = () => {
    if (id==="first" || id==="end") $("range").value = "part"
    const [a,b] = bounds()
    if (![a,b].every(Number.isSafeInteger) || a<0 || a>=b || b>songEnd()) {
      $("first").value = 0
      $("end").value = songEnd()
      report("Selection reset. Choose a start and end inside the song.",true)
    }
    seek(bounds()[0])
    drawBoard()
  }
}
$("zoom").oninput = drawBoard
window.addEventListener("resize",()=>{ if (session) drawBoard() })
window.addEventListener("beforeunload",event=>{
  if (unsaved) {
    event.preventDefault()
    event.returnValue = true
  }
})
window.addEventListener("keydown",event=>{
  if (/INPUT|SELECT|TEXTAREA/.test(event.target.tagName)) return
  const key = event.key.toLowerCase()
  if (key===" " && (event.target.tagName!=="BUTTON" || event.target.classList.contains("clip"))) $("play").click()
  else if (key==="home") $("home").click()
  else if (key==="z" && (event.ctrlKey || event.metaKey)) $(event.shiftKey ? "redo" : "undo").click()
  else if (key==="delete") $("delete").click()
  else return
  event.preventDefault()
})
safe(()=>load(decode("initial"),$("name").textContent))
