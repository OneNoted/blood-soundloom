let engine, measures, systems, context, player, cursor = 0, loop = false
let lastSystem, preview, selectedNote, onNote, onStop
const bounds = () => [measures[num("first")].start,measures[num("last")].end]
const message = (text,error=false) => {
  $("message").textContent = text
  $("message").classList.toggle("error",error)
}
const safely = fn => {
  try { return fn() } catch(e) { message(e.message,true) }
}
function make(parent,tag,text="",style="") {
  const node = document.createElement(tag)
  node.className = style
  node.textContent = text
  parent.append(node)
  return node
}
function vector(parent,tag,attributes) {
  const element = document.createElementNS("http://www.w3.org/2000/svg",tag)
  for (const [k,v] of Object.entries(attributes)) element.setAttribute(k,v)
  parent.append(element)
  return element
}
function amplitude(performance=engine) {
  const result = performance.render(...bounds(),num("speed"),num("click"))
  const peak = result.peak ? (20*Math.log10(result.peak/32768)).toFixed(2) : "−∞"
  $("levels").textContent = peak+" dBFS · "+result.clipped+" clipped"
  $("levels").classList.toggle("error",result.clipped>0)
  return result
}
function startContext() {
  context ??= new AudioContext()
  context.resume().catch(e=>message(e.message,true))
}
function timeText(seconds) {
  seconds = Math.round(seconds*10)/10
  return String(Math.floor(seconds/60)).padStart(2,"0")+":"+(seconds%60).toFixed(1).padStart(4,"0")
}
function show(frame) {
  $("clock").textContent = timeText(frame/engine.rate)
  const bar = measures.find(m=>m.end>frame) || measures.at(-1)
  const system = bar.system
  if (system!==lastSystem) {
    if (lastSystem) {
      lastSystem.line.style.display = "none"
      for (const node of lastSystem.events) node.classList.remove("active")
    }
    lastSystem = system
    system.line.style.display = ""
    if (player && $("follow").checked) {
      const top = $("transport").getBoundingClientRect().bottom
      const rect = system.svg.getBoundingClientRect()
      if (rect.top<top || rect.bottom>innerHeight) {
        window.scrollBy({top:rect.top-top-12,behavior:"instant"})
      }
    }
  }
  for (const node of system.events) {
    const active = frame>=Number(node.dataset.start) && frame<Number(node.dataset.end)
    node.classList.toggle("active",active)
  }
  const i = bar.beats.findLastIndex(b=>b.frame<=frame)
  const a = bar.beats[Math.min(Math.max(0,i),bar.beats.length-2)]
  const b = bar.beats[Math.min(Math.max(0,i)+1,bar.beats.length-1)]
  const x = a.x+(b.x-a.x)*(frame-a.frame)/(b.frame-a.frame)
  system.line.setAttribute("transform","translate("+x+" 0)")
  if (player && $("follow").checked && $("paper").scrollWidth>$("paper").clientWidth) {
    const left = system.line.getBoundingClientRect().left
    if (left<0 || left>innerWidth-24) $("paper").scrollLeft += left-100
  }
  for (const m of measures) m.node.classList.toggle("active",bar===m)
}
function positionNow() {
  if (context.currentTime<player.when) return cursor
  const {start,first,end,speed} = player
  const frames = Math.max(0,Math.floor((context.currentTime-start)*engine.rate*speed/100))
  return loop ? first+frames%(end-first) : Math.min(end,first+frames)
}
function stop(pause=false) {
  if (onStop) onStop()
  if (player) {
    if (pause) cursor = positionNow()
    player.lead?.stop()
    player.source.stop()
    cancelAnimationFrame(player.animation)
    player = null
  }
  if (preview) { preview.stop(); preview = null }
  $("play").textContent = "▶ Play"
  if (measures?.length) show(cursor)
}
function frameLoop() {
  if (!player) return
  const now = positionNow()
  if (now>=player.end) return stop()
  show(now)
  if (context.currentTime<player.when) $("clock").textContent = "−"+(player.when-context.currentTime).toFixed(1)
  player.animation = requestAnimationFrame(frameLoop)
}
function play(performance=engine) {
  if (player) return stop(true)
  stop()
  startContext()
  const speed = num("speed")
  const [first,end] = bounds()
  const {samples} = amplitude(performance)
  const {channels,rate} = engine
  const audio = context.createBuffer(channels,samples.length/channels,rate)
  for (let c=0;c<channels;c++) {
    const data = audio.getChannelData(c)
    for (let i=0;i<data.length;i++) data[i] = samples[channels*i+c]/32768
  }
  const source = context.createBufferSource()
  source.buffer = audio
  source.loop = loop
  source.connect(context.destination)
  if (cursor<first || cursor>=end) cursor = first
  const offset = (engine.scaled(cursor,speed)-engine.scaled(first,speed))/rate
  let lead, when = context.currentTime
  if (num("count")) {
    const tempo = all($("paper"),".tempo").findLast(node=>Number(node.parentElement.dataset.frame)<=cursor)
    const intro = engine.countIn(parseInt(tempo.textContent,10),speed,num("count"),num("click")||60)
    const count = context.createBuffer(1,intro.length,rate)
    const channel = count.getChannelData(0)
    for (let i=0;i<intro.length;i++) channel[i] = intro[i]/32768
    lead = context.createBufferSource()
    lead.buffer = count
    lead.connect(context.destination)
    when = context.currentTime+.02
    lead.start(when)
    when += count.duration
  }
  source.start(when,offset)
  player = {source,lead,when,first,end,start:when-offset,speed}
  lastSystem.line.style.display = "none"
  lastSystem = null
  $("play").textContent = "Ⅱ Pause"
  frameLoop()
}
function chooseNote(note) {
  stop()
  selectedNote?.classList.remove("chosen")
  selectedNote = note
  selectedNote.classList.add("chosen")
  const data = note.dataset
  const index = Number(data.part)
  const event = note.closest(".event").dataset
  cursor = Number(event.start)
  show(cursor)
  message(engine.part[index].name+" · "+note.querySelector("title").textContent)
  if (onNote) onNote(note)
  startContext()
  const raw = engine.audition(index,Number(data.key))
  const audio = context.createBuffer(1,raw.length,engine.rate)
  const samples = audio.getChannelData(0)
  for (let i=0;i<samples.length;i++) samples[i] = raw[i]/120000
  preview = context.createBufferSource()
  preview.buffer = audio
  preview.connect(context.destination)
  preview.start()
}
function chooseBar(i,extend) {
  if (extend) $("last").value = Math.max(num("first"),i)
  else {
    $("first").value = i
    if (num("last")<i) $("last").value = i
  }
  cursor = bounds()[0]
  stop()
}
function locateScore() {
  measures = []
  $("first").replaceChildren()
  $("last").replaceChildren()
  systems = all($("paper"),".system").map(svg=>{
    const height = svg.viewBox.baseVal.height
    const line = vector(svg,"line",{class:"line",x1:0,x2:0,y1:43,y2:height-16})
    line.style.display = "none"
    const system = {svg,line,events:all(svg,".event")}
    const underlay = vector(svg,"g",{})
    svg.prepend(underlay)
    let left = 176
    for (const node of all(svg,".measure")) {
      const beats = all(node,".beat,.boundary").map(n=>({frame:Number(n.dataset.frame),x:Number(n.dataset.x)}))
      const [start,end] = [beats[0].frame,beats.at(-1).frame]
      const index = measures.length
      measures.push({start,end,beats,system,node})
      const seek = vector(underlay,"rect",{class:"seek",x:left,y:0,width:beats.at(-1).x-left,height})
      left = beats.at(-1).x
      node.onclick = seek.onclick = e=>chooseBar(index,e.shiftKey)
      for (const id of ["first","last"]) $(id).add(new Option(index+1,index))
    }
    svg.onclick = e=>{
      const note = e.target.closest(".note")
      if (note) safely(()=>chooseNote(note))
    }
    return system
  })
  $("last").value = measures.length-1
}
function setLevels() {
  stop(true)
  const gains = engine.gains()
  for (const row of all($("paper"),".music")) row.classList.toggle("quiet",!gains[Number(row.dataset.part)])
  $("levels").textContent = "Ready"
  $("levels").classList.remove("error")
}
function mixer() {
  $("parts").replaceChildren()
  for (const p of engine.part) {
    const label = make($("parts"),"div","","parthead")
    const name = make(label,"strong",p.name)
    name.title = p.name
    const amount = make(label,"output",p.level+"%")
    for (const mode of ["mute","solo"]) {
      const button = make(label,"button",mode[0].toUpperCase())
      button.title = mode+" "+p.name
      button.setAttribute("aria-label",button.title)
      button.setAttribute("aria-pressed",p[mode])
      button.onclick = ()=>{
        p[mode] = !p[mode]
        p[mode==="mute" ? "solo" : "mute"] = false
        mixer()
      }
    }
    const slider = make($("parts"),"input")
    Object.assign(slider,{type:"range",min:0,max:200,value:p.level})
    slider.setAttribute("aria-label",p.name+" level")
    slider.oninput = () => {
      p.level = Number(slider.value)
      amount.textContent = p.level+"%"
      setLevels()
    }
  }
  setLevels()
}
function download(parts,name,type) {
  const a = document.createElement("a")
  a.href = URL.createObjectURL(new Blob(parts,{type}))
  a.download = name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function mount() {
  engine = openPerformance()
  selectedNote = lastSystem = null
  cursor = 0
  locateScore()
  mixer()
  document.documentElement.style.setProperty("--top",$("transport").offsetHeight+"px")
}
$("play").onclick = ()=>safely(play)
$("back").onclick = ()=>chooseBar(num("first"),false)
$("whole").onclick = ()=>{
  $("last").value = measures.length-1
  chooseBar(0,false)
}
$("loop").onclick = ()=>{
  if (player && loop && context.currentTime>=player.when) player.start = context.currentTime-(positionNow()-player.first)/engine.rate*100/player.speed
  loop = !loop
  if (player) player.source.loop = loop
  $("loop").setAttribute("aria-pressed",loop)
}
$("first").onchange = ()=>chooseBar(num("first"),false)
$("last").onchange = ()=>chooseBar(num("last"),true)
$("speed").oninput = $("click").oninput = ()=>{
  $("percent").textContent = num("speed")+"%"
  $("volume").textContent = num("click") ? num("click")+"%" : "Off"
  setLevels()
}
$("reset").onclick = ()=>{
  for (const p of engine.part) Object.assign(p,{mute:false,solo:false,level:100})
  mixer()
}
$("print").onclick = ()=>window.print()
$("wav").onclick = ()=>safely(()=>{
  const {header,samples} = amplitude()
  download([header,samples],document.title+".wav","audio/wav")
})
window.addEventListener("resize",()=>document.documentElement.style.setProperty("--top",$("transport").offsetHeight+"px"))
window.addEventListener("keydown",event=>{
  if (/INPUT|SELECT|TEXTAREA|BUTTON/.test(event.target.tagName) || event.defaultPrevented) return
  if (event.key===" ") $("play").click()
  else if (event.key==="Home") $("back").click()
  else return
  event.preventDefault()
})
if ($("plan")) safely(mount)
