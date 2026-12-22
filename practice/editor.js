const editToggle = make(document.querySelector("#transport .right"),"button","Edit")
editToggle.id = "editToggle"
const source = $("source")
const undoStack = [], redoStack = []
const historyLimit = 32
let title = "Study", selected, library, revision = 0, pending, baseline = "", checkpoint = ""
let draftPlayback = false, reviewed = false, typed = false, mountedSource, lastReview
const starter = "tempo 108\nrate 24000\nkey C major\nmeter 4/4\n\npart Tune mono C4 C6 sine 30\n| C4 D4 E4 G4\n| F4 E4 D4 C4\n"
const written = () => source.value
function editorVisible(visible) {
  document.body.classList.toggle("hide-editor",!visible)
  editToggle.setAttribute("aria-pressed",visible)
}
function updateButtons() {
  const valid = reviewed && checkpoint===written()
  for (const id of ["play","back","loop","whole","first","last","reset"]) $(id).disabled = !valid
  for (const id of ["wav","print","midi","musicxml","playerFile"]) $(id).disabled = !valid || draftPlayback
  $("controls").inert = !valid
  $("keyPanel").hidden = !valid || draftPlayback
  $("paper").classList.toggle("stale",!valid && !!engine)
  $("paper").classList.toggle("waiting",!engine)
  $("paper").inert = !valid
  $("visible").disabled = !valid && !$("visible").value
  $("undo").disabled = !undoStack.length
  $("redo").disabled = !redoStack.length
}
function lineNumbers() {
  $("numbers").textContent = written().split("\n").map((_,i)=>i+1).join("\n")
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
function selectText(line,column,focus=false) {
  const rows = written().split("\n")
  const index = Math.min(rows.length-1,Math.max(0,line-1))
  const row = rows[index]
  const bytes = new TextEncoder().encode(row).slice(0,column-1)
  const offset = new TextDecoder().decode(bytes).length
  const start = rows.slice(0,index).reduce((n,s)=>n+s.length+1,0)+offset
  const length = row.slice(offset).split(" ")[0].length
  if (focus) source.focus({preventScroll:true})
  $("numbers").classList.add("located")
  $("numbers").style.setProperty("--pos",index*20+"px")
  source.setSelectionRange(start,start+length)
  source.scrollTop = Math.max(0,index*20-source.clientHeight/2)
  if (focus) source.scrollIntoView({block:"nearest"})
  source.scrollLeft = Math.max(0,offset*8-80)
  $("numbers").scrollTop = source.scrollTop
}
function inspectNote(node) {
  const data = node.dataset
  const event = node.closest(".event").dataset
  const line = Number(data.line||event.restLine)
  const column = Number(data.column||event.restColumn)
  if (!line) return
  editorVisible(true)
  selected = {line,column,key:Number(data.key||0)}
  selectedNote?.classList.remove("chosen")
  selectedNote = node
  node.classList.add("chosen")
  selectText(line,column)
  $("pitch").value = data.name||""
  $("duration").value = event.length
  $("velocity").value = data.velocity||100
  const held = event.held==="1"
  for (const button of all($("selection"),"[data-edit]")) {
    const action = button.dataset.edit
    button.hidden = (action==="tie" && event.connect!=="1") || (action==="detach" && !held)
      || (action==="divide" && !data.key) || (held && !["divide","duration","detach"].includes(action))
      || (!data.key && !["duration","split","pitch","add"].includes(action))
  }
  $("locateAttack").hidden = !held
  $("locateAttack").onclick = ()=>{
    const target = all($("paper"),".note").find(n=>n.dataset.part===data.part && n.dataset.note===data.note)
    if (target) {
      target.scrollIntoView({block:"center",inline:"center"})
      chooseNote(target)
    }
  }
  $("velocity").closest(".inline").hidden = held || !data.key
  $("pitch").closest(".inline").hidden = held
  $("where").textContent = (held?"Held ":"")+(data.name||"Rest")+" · L"+line+" / "+column
  $("selectionHint").hidden = true
  $("selection").hidden = data.pattern==="1"
  $("unfold").hidden = data.pattern!=="1"
  $("editor").scrollTop = 0
}
onNote = inspectNote
function diagnostic(text,error=false) {
  $("diagnosis").textContent = text
  $("diagnosis").classList.toggle("error",error)
}
async function request(path,args) {
  const response = await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(args)})
  if (!response.ok) throw Error(await response.text())
  return response
}
function remember(text) {
  if (undoStack.at(-1)!==text) undoStack.push(text)
  while (undoStack.length>historyLimit) undoStack.shift()
  redoStack.length = 0
}
function showIssues(issues) {
  $("problems").replaceChildren(...all(issues,".issue"))
  const total = Number(issues.dataset.total)
  diagnostic(total+" issue"+(total===1?"":"s")+" · select a message to locate it",true)
  for (const issue of all($("problems"),".issue")) {
    const line = Number(issue.dataset.line)
    const column = Number(issue.dataset.column)
    issue.querySelector(".jump").onclick = ()=>selectText(line,column,true)
    if (issue.dataset.issue) workshopControls(issue)
    for (const button of all(issue,".fix")) {
      button.onclick = ()=>review("/adjust",{line,column,key:Number(button.dataset.key),action:button.dataset.action,value:button.dataset.value})
    }
  }
  editorVisible(true)
  $("editor").scrollTop = $("diagnosis").offsetTop-100
}
function showScore(doc,reset,anchor) {
  const mix = engine?.part
  const first = num("first"), last = num("last")
  const entire = measures && first===0 && last===measures.length-1
  const previous = cursor
  if (!$("engraving")) {
    const style = doc.querySelector("style")
    style.id = "engraving"
    document.head.prepend(style)
  }
  doc.querySelector("h1").textContent = title
  document.title = title
  $("paper").replaceChildren(...Array.from(doc.body.children))
  mount()
  if (!engine) throw Error("Unable to load the checked score")
  const names = engine.part.map(p=>p.name)
  const view = $("ensemble").dataset.selection
  $("visible").replaceChildren(new Option("All parts",""),...names.map(n=>new Option(n,n)))
  $("visible").value = view
  if (!reset && mix) {
    for (const part of engine.part) {
      const prior = mix.find(p=>p.name===part.name)
      if (prior) Object.assign(part,prior)
    }
    if (!entire) {
      $("first").value = Math.min(first,measures.length-1)
      $("last").value = Math.min(last,measures.length-1)
    }
    cursor = Math.min(previous,measures.at(-1).end-1)
    mixer()
  }
  for (const rest of all($("paper"),".event:not([data-rest-line='0']) .rest")) {
    rest.onclick = ()=>{
      stop()
      cursor = Number(rest.closest(".event").dataset.start)
      show(cursor)
      inspectNote(rest)
    }
  }
  if (anchor) {
    const notes = all($("paper"),".note").filter(node=>Number(node.dataset.line)===anchor.line && Number(node.dataset.column)===anchor.column)
    const target = notes.find(n=>Number(n.dataset.key)===anchor.key)||notes[0]
    if (target) inspectNote(target)
  }
  reviewed = true
  draftPlayback = !!$("draftFlag")
  mountedSource = written()
  if (!draftPlayback && $("keyOptions").open) refreshKeys()
  diagnostic("Checked · "+measures.length+" bars · "+engine.part.length+" parts")
  if (reset && window.innerWidth<=1120) editorVisible(false)
}
function review(...args) {
  lastReview = performReview(...args)
  return lastReview
}
async function performReview(path="/review",args={},reset=false) {
  clearTimeout(pending)
  const id = ++revision
  const text = written()
  const part = $("visible").value
  const anchor = path==="/adjust" ? args : null
  stop()
  reviewed = false
  typed = false
  clearSelection()
  updateButtons()
  const priorIssues = all($("problems"),".issue")
  $("problems").replaceChildren()
  diagnostic("Checking…")
  try {
    const response = await request(path,{...args,source:text,part})
    const update = await response.json()
    if (revision!==id || text!==written()) return
    if (update.source!==text) {
      remember(text)
      source.value = update.source
      lineNumbers()
    }
    checkpoint = written()
    const doc = new DOMParser().parseFromString(update.page,"text/html")
    const issues = doc.getElementById("issues")
    issues?.remove()
    if (!issues || doc.getElementById("plan")) showScore(doc,reset,anchor)
    if (issues) showIssues(issues)
  } catch(e) {
    if (revision!==id) return
    diagnostic(e.message,true)
    reviewed = !!engine && mountedSource===written() && checkpoint===written()
    if (text===written() && !reset) $("problems").replaceChildren(...priorIssues)
    editorVisible(true)
    $("diagnosis").scrollIntoView({block:"nearest"})
  }
  updateButtons()
}
function restore(from,to) {
  if (!from.length) return
  to.push(written())
  source.value = from.pop()
  lineNumbers()
  review()
}
function accept(text,name) {
  if (baseline!==written() && !confirm("Replace unsaved score edits?")) return false
  title = name
  baseline = source.value = text
  undoStack.length = redoStack.length = 0
  $("visible").replaceChildren(new Option("All parts",""))
  source.scrollTop = 0
  lineNumbers()
  message("Choose a printed note or edit the score text.")
  review("/review",{},true)
  return true
}
source.oninput = ()=>{
  ++revision
  if (!typed) remember(checkpoint)
  typed = true
  reviewed = false
  stop()
  clearSelection()
  lineNumbers()
  updateButtons()
  $("problems").replaceChildren()
  clearTimeout(pending)
  diagnostic("Draft changed")
  pending = setTimeout(()=>review(),450)
}
source.onscroll = ()=>{ $("numbers").scrollTop = source.scrollTop }
editToggle.onclick = ()=>editorVisible(document.body.classList.contains("hide-editor"))
$("check").onclick = ()=>review()
$("visible").onchange = ()=>review("/review",{},true)
$("voice").onclick = ()=>review("/voice")
$("undo").onclick = ()=>restore(undoStack,redoStack)
$("redo").onclick = ()=>restore(redoStack,undoStack)
$("blank").onclick = ()=>{ if (accept(starter,"Study")) $("library").selectedIndex = -1 }
$("open").onchange = async event=>{
  const file = event.target.files[0]
  event.target.value = ""
  if (!file) return
  if (file.size>1048576) return diagnostic("Open up to 1 MiB",true)
  try {
    let text = await file.text()
    if (/\.(musicxml|xml)$/i.test(file.name)) {
      diagnostic("Reading MusicXML…")
      text = await (await request("/fromxml",{source:text})).text()
    }
    if (accept(text,file.name.replace(/\.(staff|choir|musicxml|xml|txt)$/i,""))) $("library").selectedIndex = -1
  } catch(e) { diagnostic(e.message,true) }
}
$("save").onclick = ()=>{
  download([written()],title+(written().includes("| *")?".choir":".staff"),"text/plain")
  baseline = written()
}
async function exportFile(route) {
  try {
    const response = await request(route,{source:written(),part:$("visible").value})
    if (route==="/player") {
      const doc = new DOMParser().parseFromString(await response.text(),"text/html")
      doc.title = title
      doc.querySelector("h1").textContent = title
      download(["<!doctype html>",doc.documentElement.outerHTML],title+".html","text/html")
    } else if (route==="/musicxml") {
      const doc = new DOMParser().parseFromString(await response.text(),"application/xml")
      doc.querySelector("work-title").textContent = title
      const part = $("visible").value
      download([new XMLSerializer().serializeToString(doc)],title+(part?"-"+part:"")+".musicxml","application/vnd.recordare.musicxml+xml")
    } else download([await response.blob()],title+".mid","audio/midi")
  } catch(e) { diagnostic(e.message,true) }
}
$("musicxml").onclick = ()=>exportFile("/musicxml")
$("midi").onclick = ()=>exportFile("/midi")
$("playerFile").onclick = ()=>exportFile("/player")
for (const button of all($("editor"),"[data-edit]")) {
  button.onclick = ()=>{
    if (!selected) return
    const {edit,field,value} = button.dataset
    review("/adjust",{...selected,action:edit,value:field ? $(field).value : value||""})
  }
}
window.addEventListener("keydown",event=>{
  if ((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="z") {
    event.preventDefault()
    $(event.shiftKey?"redo":"undo").click()
  }
})
window.addEventListener("beforeunload",event=>{
  if (baseline!==written()) {
    event.preventDefault()
    event.returnValue = true
  }
})
async function initialize() {
  editorVisible(true)
  updateButtons()
  const data = await (await fetch("/scores")).json()
  library = data.scores
  $("library").replaceChildren(...Object.keys(library).map(name=>new Option(name,name)))
  $("library").value = data.initial
  $("library").onchange = ()=>{
    const name = $("library").value
    if (!accept(library[name],name)) $("library").value = title
  }
  accept(library[data.initial],data.initial)
}
const startup = initialize().catch(e=>diagnostic(e.message,true))
