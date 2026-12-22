const percent = frames => (frames/songEnd()*100)+"%"
const colors = ["#6adcca","#edac72","#b9a2ff","#86bcff","#ff8c9f","#d9df7d"]
const list = (n,fn) => Array.from({length:n},(_,i)=>fn(i))
function element(tag,parent,className="",text="") {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = text
  parent.append(node)
  return node
}
function grid(frame,event) {
  return session.snap(Math.max(0,Math.round(frame)),event.shiftKey ? 0 : number("snap"))
}
function seekHere(event) {
  const rect = event.currentTarget.getBoundingClientRect()
  seek(grid((event.clientX-rect.left)*songEnd()/rect.width,event))
}
function ruler(parent,width) {
  const row = element("div",parent,"axis")
  const bpm = session.get(1), beats = session.get(2)
  element("div",row,"caption",bpm+" BPM  ·  "+beats+"/4")
  const axis = element("div",row,"ruler")
  axis.onclick = seekHere
  const frames = beats*60*rate/bpm
  const skip = Math.max(1,Math.ceil(songEnd()/frames*38/width))
  for (let i=0;i*frames<songEnd();i+=skip) {
    const tick = element("span",axis,"tick",String(i+1))
    tick.style.left = percent(i*frames)
  }
  session.cues.forEach((name,i)=>{
    const flag = element("button",axis,"flag",name)
    flag.style.left = percent(session.cue(i))
    flag.onclick = event => {
      event.stopPropagation()
      $("marker").value = i
      seek(session.cue(i))
    }
  })
  return percent(frames*skip)
}
function consoleStrip(parent,i) {
  const strip = element("div",parent,"strip")
  const [level,pan,state] = session.track(i)
  const name = element("strong",strip,"",session.tracks[i])
  name.title = name.textContent
  for (const [mode,title,letter] of [[1,"Mute","M"],[2,"Solo","S"]]) {
    const button = element("button",strip,"",letter)
    button.title = title+" "+name.textContent
    button.setAttribute("aria-pressed",state===mode)
    button.onclick = () => edit("mixFader",i,level,pan,state===mode?0:mode)
  }
  const controls = element("div",strip,"faders")
  for (const [value,max,label] of [[level,200,"Level"],[pan,100,"Pan"]]) {
    const input = element("input",controls)
    const display = element("output",controls,"",String(value))
    Object.assign(input,{type:"range",min:0,max,value,title:label+" "+name.textContent})
    input.setAttribute("aria-label",input.title)
    input.oninput = () => display.textContent = input.value
    input.onchange = () => edit("mixFader",i,...Array.from(controls.querySelectorAll("input"),n=>Number(n.value)),state)
  }
}
function drawWave(parent,i,width) {
  const canvas = element("canvas",parent)
  canvas.width = Math.min(4096,Math.max(1,Math.round(width)))
  canvas.height = 96
  const data = session.columns(i,canvas.width)
  const ctx = canvas.getContext("2d")
  ctx.fillStyle = "#132327"
  for (let j=0;j<canvas.width;j++) {
    const low = data[2*j]*46/32768
    const high = data[2*j+1]*46/32768
    ctx.fillRect(j,48-high,1,1+high-low)
  }
}
function clipCard(lane,index,width,stack) {
  const [track,asset,at,start,end,gain] = session.clip(index)
  const button = element("button",lane,"clip")
  button.dataset.index = index
  button.style.left = percent(at)
  button.style.width = percent(end-start)
  button.style.top = (5+stack*68)+"px"
  const title = session.sources[asset].name+"  "+gain+"%"
  element("span",button,"",title)
  button.title = title+" · "+session.sources[asset].path
  button.setAttribute("aria-pressed",index===selected)
  drawWave(button,index,width*(end-start)/songEnd())
  element("i",button,"left")
  element("i",button,"right")
  button.onclick = event => {
    event.stopPropagation()
    if (!event.detail) selectClip(index)
  }
  button.onpointerdown = event => {
    if (event.button !== 0) return
    event.preventDefault()
    selectClip(index)
    const mode = event.target.className==="left" ? 1 : event.target.className==="right" ? 2 : event.altKey ? 3 : 0
    const origin = mode===2 ? at+end-start : mode===3 ? start : at
    const delta = e => (e.clientX-event.clientX)*songEnd()/width
    const moved = e => Math.hypot(e.clientX-event.clientX,e.clientY-event.clientY)>3
    button.setPointerCapture(event.pointerId)
    button.onpointermove = e => {
      if (!moved(e)) return
      const value = grid(origin+delta(e),e)
      const dx = (value-origin)*width/songEnd()
      if (mode===0) button.style.transform = "translate("+dx+"px,"+(e.clientY-event.clientY)+"px)"
      if (mode===1) button.style.left = percent(value)
      if (mode===1 || mode===2) button.style.width = percent(end-start+(mode===1 ? -1 : 1)*(value-origin))
      report(["Move","Trim left","Trim right","Slip"][mode]+" to frame "+value)
    }
    button.onpointercancel = drawBoard
    button.onpointerup = e => {
      button.onpointermove = null
      if (!moved(e)) return drawBoard()
      const target = Array.from(document.querySelectorAll(".lane")).findIndex(node=>{
        const rect = node.getBoundingClientRect()
        return e.clientY>=rect.top && e.clientY<rect.bottom
      })
      edit("dragClip",index,mode,target<0 ? track : target,grid(origin+delta(e),e),0)
    }
  }
}
function drawRide(lane,row,width) {
  const points = session.points(row)
  if (!points.length) return
  const canvas = element("canvas",lane,"ride")
  canvas.width = Math.min(8000,Math.ceil(width))
  canvas.height = lane.offsetHeight*2
  const ctx = canvas.getContext("2d")
  ctx.lineWidth = 3
  ctx.strokeStyle = "#fff4b1"
  ctx.shadowColor = "#1f2226"
  ctx.shadowBlur = 3
  ctx.beginPath()
  for (const [at,level] of points) {
    const x = at*canvas.width/songEnd(), y = (1-level/200)*(canvas.height-12)+6
    ctx.lineTo(x,y)
    ctx.fillStyle = ctx.strokeStyle
    ctx.fillRect(x-2,y-4,5,8)
  }
  ctx.stroke()
}
function drawBoard() {
  const board = $("board")
  const width = Math.max(420,(board.parentNode.clientWidth-186)*number("zoom"))
  board.replaceChildren()
  board.style.width = (width+186)+"px"
  const bar = ruler(board,width)
  session.tracks.forEach((name,i)=>{
    const row = element("div",board,"track")
    row.style.setProperty("--color",colors[i%colors.length])
    consoleStrip(row,i)
    const lane = element("div",row,"lane")
    lane.style.backgroundSize = bar+" 100%"
    lane.onclick = seekHere
    const clips = list(session.get(7),j=>j).filter(j=>session.clip(j)[0]===i)
    clips.sort((a,b)=>session.clip(a)[2]-session.clip(b)[2])
    const ends = []
    for (const j of clips) {
      const [,,at,start,end] = session.clip(j)
      let stack = ends.findIndex(last=>last<=at)
      if (stack===-1) stack = ends.length
      ends[stack] = at+end-start
      clipCard(lane,j,width,stack)
    }
    lane.style.height = (Math.max(1,ends.length)*68+8)+"px"
    drawRide(lane,i,width)
  })
  const overlay = element("div",board,"overlay")
  const [first,end] = bounds()
  element("div",overlay,"shade").style.width = percent(first)
  element("div",overlay,"shade last").style.width = percent(songEnd()-end)
  element("div",overlay).id = "head"
  drawHead(player ? currentFrame() : cursor)
}
