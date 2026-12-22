const $ = id => document.getElementById(id)
const say = text => $("notice").textContent = text
const two = n => String(n).padStart(2, "0")
const letter = index => "ABCDEFGH"[index]
const instruments = ["", "Triangle", "Square", "Pulse", "Saw", "Pluck", "Drums", "Sine", "Organ", "Bell", "Pad"]
const drums = {36:"Kick",38:"Snare",39:"Clap",42:"Hat",45:"Tom",46:"Open"}
const pitches = Object.fromEntries(Array.from({length:96}, (_, i) =>
  [i + 12, "C C♯ D D♯ E F F♯ G G♯ A A♯ B".split(" ")[i % 12] + Math.floor(i / 12)]))
const palette = ["#ffa777","#ffd07f","#f0df89","#92dfc5","#81c8f2","#a4b1f4","#d0a6e8","#ef9bb7"]
let pattern = 0, row = 3, step = 0, bar = 0, clipboard, rendered, changed = false
const base = () => lane(row)
const at = () => cell(pattern, row, step)
const kit = () => data[base()] === 6
const mode = () => $("mode").selectedIndex === 0 ? 8 : pattern

function button(parent, text, action, title) {
  const b = document.createElement("button")
  b.textContent = text
  b.onclick = action
  if (title) b.title = title
  parent.append(b)
  return b
}

function choices(select, values) {
  select.replaceChildren()
  for (const [value, text] of Object.entries(values)) select.add(new Option(text, value))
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
    const reading = document.createElement("output")
    reading.id = id + "Value"
    wrap.append(reading)
    field.oninput = () => reading.value = field.value
  } else choices(field, options)
  field.onchange = () => apply(Number(field.value))
  wrap.append(field)
  ;($(panel).querySelector(".fields") || $(panel)).append(wrap)
}

function show(id, value) {
  $(id).value = value
  if ($(id + "Value")) $(id + "Value").value = value
}

function edit(action, message = "Edited") {
  const ok = update(action)
  if (ok) changed = true
  say(ok ? message : "Outside the available range")
  refresh(ok)
}

function changeLane(field, value) {
  const args = [...data.slice(base(), base() + 5)]
  args[field] = value
  if (field === 0 && value === 6) args[3] = 36
  edit(() => call("setLane", BigInt(row), ...args))
}

function changeNote(field, value) {
  const note = [...data.slice(at(), at() + 4)]
  note[field] = value
  edit(() => call("note", BigInt(pattern), BigInt(row), BigInt(step), ...note))
}

function toggle() {
  changeNote(0, data[at()] ? 0 : data[base() + 3])
}

const sliders = ["attack", "decay", "sustain", "release"]

function configure() {
  const shapeRanges = [[4,128],[0,508],[0,100],[4,128]]
  sliders.forEach((id, i) => {
    control("shape", id, ["Attack", "Decay", "Sustain", "Release"][i], shapeRanges[i], () => {
      const values = sliders.map(name => BigInt($(name).value))
      edit(() => call("setShape", BigInt(row), ...values))
    })
    $(id).step = i === 2 ? 1 : 4
  })

  for (const [id,label,offset,low,high] of [
    ["bpm","BPM",3,60,220],["swing","Swing",6,0,40],["volume","Master",5,0,100],
    ["delay","Echo",7,0,100],["time","Echo steps",8,1,8],["tone","Darken",9,0,100],["drive","Drive",10,0,100]
  ]) {
    control(offset <= 6 ? "clock" : "effects", id, label, [low,high], n => edit(() => {
      data[offset] = n
      return true
    }))
  }
  control("channel","instrument","Voice",Object.fromEntries([...instruments.entries()].slice(1)), n => changeLane(0,n))
  control("channel","root","Key",pitches,n => changeLane(3,n))
  control("channel","gain","Level",[0,100],n => changeLane(1,n))
  control("channel","pan","Pan",[0,100],n => changeLane(2,n))
  control("detail","index","Step",[1,16],n => {step = n - 1; refresh(false)})
  control("detail","pitch","Pitch",pitches,n => changeNote(0,n))
  control("detail","velocity","Velocity",[1,100],n => changeNote(1,n))
  control("detail","gate","Gate",[1,100],n => changeNote(2,n))
  control("detail","hits","Hits",[1,4],n => changeNote(3,n))
  control("detail","hold","Hold steps",[1,252],()=>{})
  $("hold").type="number"
  $("hold").onchange = () => {
    const n = Number($("hold").value)
    if (Number.isInteger(n) && n>=1 && n<=252) changeNote(3,n===1 ? 1 : n+3)
    else controls()
  }
  $("holdValue").hidden = true
  control("generator","pulses","Notes",[1,16],()=>{})
  control("generator","phase","Start",[1,16],()=>{})
  control("generator","scale","Scale",{0:"One key",1:"Major",2:"Minor",3:"Minor pentatonic"},()=>{})
  show("pulses",5)
  show("phase",1)
}

function controls() {
  $("sample").textContent = samplePos(row) ? "Edit sample" : "Load sample"
  sliders.forEach((id, i) => show(id, Number(call("shapeControl", BigInt(row), BigInt(i)))))

  for (const [id,n] of Object.entries({bpm:3,volume:5,swing:6,delay:7,time:8,tone:9,drive:10})) show(id,data[n])
  choices($("root"),kit() ? drums : pitches)
  choices($("pitch"),{0:"Rest",...(kit() ? drums : pitches)})
  show("instrument",data[base()])
  show("root",data[base()+3])
  show("gain",data[base()+1])
  show("pan",data[base()+2])
  show("index",step + 1)
  ;["pitch","velocity","gate"].forEach((id,i)=>show(id,data[at()+i]))
  const mode = data[at()+3]
  show("hits",mode > 4 ? 1 : mode)
  show("hold",mode > 4 ? mode - 3 : 1)
  $("toggle").textContent = data[at()] ? "Remove" : "Add"
  $("scale").disabled = $("up").disabled = $("down").disabled = kit()
  $("undo").disabled = !historyBack.length
  $("redo").disabled = !historyNext.length
  $("channel").querySelector("h2").textContent = "Lane " + two(row+1)
  $("detail").querySelector("h2").textContent = letter(pattern) + " / " + two(step+1)
  document.body.style.setProperty("--lane",palette[row])
}

function strips() {
  $("patterns").replaceChildren()
  for (let i=0;i<8;i++) {
    const b = button($("patterns"),letter(i),()=>{pattern=i; refresh(mode() !== 8)})
    b.setAttribute("aria-pressed",pattern===i)
  }
  bar = Math.min(bar,data[4]-1)
  $("bars").replaceChildren()
  for (let i=0;i<data[4];i++) {
    const b = button($("bars"),letter(data[16+i]),()=>{bar=i;pattern=data[16+i];refresh(mode() !== 8)},"Bar "+(i+1))
    b.setAttribute("aria-pressed",bar===i)
  }
  $("append").textContent = "+ "+letter(pattern)
  $("append").disabled = data[4]===16
  $("remove").disabled = data[4]===1
}

function makeGrid() {
  const grid = $("grid")
  const label = document.createElement("strong")
  label.textContent = "Sequence"
  grid.append(label)
  for(let i=0;i<16;i++) {
    const n=document.createElement("span")
    n.textContent=two(i+1)
    n.id="tick"+i
    grid.append(n)
  }
  for(let r=0;r<8;r++) {
    const wrap=document.createElement("div")
    wrap.className="strip"
    wrap.style.setProperty("--ink",palette[r])
    const name=button(wrap,"",()=>{row=r;refresh(false)})
    name.id="name"+r
    const mute=button(wrap,"M",()=>{row=r;changeLane(4,1-data[base()+4])},"Mute lane "+(r+1))
    mute.id="mute"+r
    grid.append(wrap)
    for(let i=0;i<16;i++) {
      const pad=button(grid,"",e=>{
        row=r;step=i
        if(e.shiftKey) refresh(false)
        else toggle()
      })
      pad.className="pad"
      pad.style.setProperty("--ink",palette[r])
      pad.id="pad"+r+"-"+i
      pad.tabIndex=-1
    }
  }
}

function paint() {
  for(let r=0;r<8;r++) {
    const offset=lane(r)
    const kind=data[offset]
    const notes=kind === 6 ? drums : pitches
    $("name"+r).textContent=two(r+1)+"  "+(samplePos(r) ? "Sample" : kind===6 ? notes[data[offset+3]] : instruments[kind])
    $("name"+r).setAttribute("aria-pressed",r===row)
    const muted=!!data[offset+4]
    $("mute"+r).setAttribute("aria-pressed",muted)
    for(let i=0;i<16;i++) {
      const pad=$("pad"+r+"-"+i)
      const idx=cell(pattern,r,i)
      const key=data[idx]
      pad.textContent=key ? notes[key] : ""
      pad.classList.toggle("chosen",r===row&&step===i)
      pad.classList.toggle("muted",muted)
      pad.classList.toggle("beat",i%4===0)
      pad.setAttribute("aria-pressed",!!key)
      pad.setAttribute("aria-label","Lane "+(r+1)+", step "+(i+1)+", "+(notes[key]||"rest"))
      const value = data[idx+3]
      pad.dataset.hits = key ? (value > 4 ? "↔" + (value - 3) : "•".repeat(value)) : ""
      pad.style.setProperty("--vel",data[idx+1]+"%")
    }
  }
}

function draw(samples) {
  const canvas=$("scope")
  const ctx=canvas.getContext("2d")
  const w=canvas.width
  const h=canvas.height
  ctx.clearRect(0,0,w,h)
  ctx.fillStyle="#92dfc5"
  for(let x=0;x<w;x++){
    let peak=0
    const end=Math.floor((x+1)*samples.length/w)
    for(let i=Math.floor(x*samples.length/w);i<end;i++) peak=Math.max(peak,Math.abs(samples[i]))
    const height=Math.max(2,peak*h/32768)
    ctx.fillRect(x,(h-height)/2,1,height)
  }
}

function refresh(remix=true) {
  strips()
  controls()
  paint()
  if (!$("roll").hidden) renderRoll()
  if(remix){
    rendered=mix(mode())
    draw(rendered)
    if(source) transport(rendered)
  }
}

function play() {
  if(source) {
    disarm()
    source.stop()
    source=null
  } else transport(rendered)
  $("play").textContent=source ? "■ Stop" : "▶ Play"
}

function progressLoop(){
  const pos=progress()*frames
  let current=0
  if(source) {
    const steps = mode()===8 ? data[4]*16 : 16
    current = Number(wasm.beatAt(clockBpm,clockSwing,BigInt(rate),BigInt(steps),BigInt(Math.floor(pos)),false))
  }
  const b=Math.floor(current/16)
  if (!$("roll").hidden) {
    for(let i=0;i<16;i++) $("rollTick"+i).classList.toggle("playing",!!source && i===current%16)
  }
  $("position").textContent=two(b+1)+"."+two(current%16+1)
  for(let i=0;i<16;i++) $("tick"+i).classList.toggle("playing",!!source && i===current%16)
  Array.from($("bars").children).forEach((el,i)=>el.classList.toggle("playing",!!source&&mode()===8&&i===b))
  requestAnimationFrame(progressLoop)
}

function fill(count) {
  edit(()=>call("rhythm",BigInt(pattern),BigInt(row),BigInt(count),BigInt($("phase").value-1),BigInt(data[base()+3]),kit()?0n:BigInt($("scale").value)))
}

function historyMove(from,to) {
  restore(from,to)
  changed=true
  refresh()
}

function newProject(name) {
  disarm()
  pattern=bar=step=0
  row=3
  edit(()=>call(name) && installBank(new Uint8Array()),name==="starter"?"Demo loaded":"Empty project")
}

function bind(){
  $("text").onclick = () => {
    $("code").value = writeTracker()
    $("issue").textContent = ""
    $("tracker").showModal()
  }
  $("cancel").onclick = () => $("tracker").close()
  $("saveText").onclick = () => download($("code").value, "slt", "text/plain")
  $("apply").onclick = () => {
    const error = readTracker(new TextEncoder().encode($("code").value))
    $("issue").textContent = error
    if (error) {
      const match = error.match(/line (\d+)/)
      if (match) {
        const lines = $("code").value.split("\n")
        const n = Number(match[1]) - 1
        const start = lines.slice(0,n).join("\n").length + (n > 0 ? 1 : 0)
        $("code").focus()
        $("code").setSelectionRange(start, start + (lines[n] || "").length)
      }
      return
    }
    changed = true
    $("tracker").close()
    say("Tracker updated")
    refresh()
  }

  $("help").onclick=()=>document.querySelector("dialog").showModal()
  $("mode").onchange=()=>{disarm();refresh()}
  $("play").onclick=play
  $("listen").onclick=()=>audition(row,data[at()]||data[base()+3])
  $("toggle").onclick=toggle
  $("demo").onclick=()=>newProject("starter")
  $("empty").onclick=()=>newProject("reset")
  $("undo").onclick=()=>historyMove(historyBack,historyNext)
  $("redo").onclick=()=>historyMove(historyNext,historyBack)
  $("copy").onclick=()=>{
    clipboard=data.slice(cell(pattern,0,0),cell(pattern,0,0)+512)
    $("paste").disabled=false
    say("Copied "+letter(pattern))
  }
  $("paste").onclick=()=>edit(()=>{data.set(clipboard,cell(pattern,0,0));return true})
  $("append").onclick=()=>edit(()=>call("insertBar",BigInt(data[4]),pattern))
  $("remove").onclick=()=>edit(()=>call("removeBar",BigInt(bar)))
  $("fill").onclick=()=>fill($("pulses").value)
  $("clear").onclick=()=>fill(0)
  for(const [id,delta] of [["down",-12],["up",12]]) $(id).onclick=()=>edit(()=>call("transpose",BigInt(pattern),BigInt(row),delta))
  for(const [id,delta] of [["back",15n],["forward",1n]]) $(id).onclick=()=>edit(()=>call("rotate",BigInt(pattern),BigInt(row),delta))
  $("midi").onclick=()=>download(midiBytes(),"mid","audio/midi")
  $("wav").onclick=()=>download(wavBytes(),"wav","audio/wav")
  $("save").onclick=()=>{
    download(sessionBytes(),sampleBank.length ? "slb" : "slp","application/octet-stream")
    changed=false
    say("Project downloaded")
  }
  $("open").onclick=()=>$("file").click()
  $("file").onchange=async e=>{
    const f=e.target.files[0]
    e.target.value=""
    if(!f) return
    if(f.size>size+bankCapacity) return say("File exceeds session capacity")
    try {
      const buf=new Uint8Array(await f.arrayBuffer())
      const error = readProject(buf)
      if(error) return say(error)
      disarm()
      pattern = bar = step = 0
      changed = true
      $("mode").selectedIndex = 0
      if (buf[0] === 77) {
        const [shifted, shortened] = new BigUint64Array(wasm.memory.buffer, scratch + 1048576, 2)
        say("MIDI · " + shifted + " shifted starts · " + shortened + " shortened gates")
      } else say("Opened " + f.name)
      refresh()
    } catch {say("Could not read the file")}
  }
  window.addEventListener("beforeunload",e=>{
    if(changed) {e.preventDefault();e.returnValue=true}
  })
  document.addEventListener("keydown",e=>{
    if(document.querySelector("dialog[open]")||e.target.matches("input,select")) return
    if(e.code==="Space"){e.preventDefault();if(!e.repeat) play();return}
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="z"){
      e.preventDefault()
      $(e.shiftKey?"redo":"undo").click()
      return
    }
    if(!e.target.closest("#steps")) return
    if(e.key==="ArrowLeft") step=(step+15)%16
    else if(e.key==="ArrowRight") step=(step+1)%16
    else if(e.key==="ArrowUp") row=(row+7)%8
    else if(e.key==="ArrowDown") row=(row+1)%8
    else if(e.key==="Enter"&&!e.target.matches("button")) toggle()
    else return
    e.preventDefault()
    $("steps").focus()
    refresh(false)
    $("pad"+row+"-"+step).scrollIntoView({block:"nearest",inline:"nearest"})
  })
}

if(!call("starter")) throw Error("Invalid demo")
if (embedded) {
  const error = readProject(Uint8Array.from(atob(embedded), c=>c.charCodeAt(0)))
  if (error) throw Error(error)
  historyBack.length = 0
}
configure()
makeGrid()
bindRoll()
bindKeyboard()
bindSampler()
bind()
refresh()
say(embedded ? "Session loaded" : "Demo · Low tide")
progressLoop()
