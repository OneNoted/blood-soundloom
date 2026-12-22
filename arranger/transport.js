let session, context, player, cursor = 0, selected = 0
let looping = false
const number = id => Number($(id).value)
const songEnd = () => session.get(4)
const bounds = () => $("range").value === "all" ? [0,songEnd()] : [number("first"),number("end")]
const timeText = frame => {
  const ms = Math.floor(frame/24)
  const pad = x => String(x).padStart(2,"0")
  return pad(Math.floor(ms/60000)) + ":" + pad(Math.floor(ms/1000)%60) + "." + String(ms%1000).padStart(3,"0")
}
function report(message,error=false) {
  $("status").textContent = message
  $("status").classList.toggle("error",error)
}
function safe(action) {
  try { return action() } catch (e) { report(e.message,true) }
}
function drawHead(frame) {
  $("time").textContent = timeText(frame)
  $("head").style.left = percent(frame)
  if (document.activeElement !== $("cursor")) $("cursor").value = frame
}
function halt(pause=false) {
  if (player) {
    if (pause) cursor = currentFrame()
    cancelAnimationFrame(player.animation)
    player.source.stop()
    player = null
  }
  $("play").textContent = "▶ Play"
  drawHead(cursor)
}
function seek(frame) {
  halt()
  cursor = Math.min(songEnd(),Math.max(0,Math.round(frame)))
  drawHead(cursor)
  $("cursor").value = cursor
}
function currentFrame() {
  const {start,first,end} = player
  const head = Math.max(0,Math.floor((context.currentTime-start)*rate))
  return looping ? first + head%(end-first) : Math.min(end,first+head)
}
function animate() {
  if (!player) return
  const frame = currentFrame()
  if (frame >= player.end) return halt()
  drawHead(frame)
  player.animation = requestAnimationFrame(animate)
}
function bounce() {
  const {header,samples,peak,clipped} = session.render(...bounds(),number("stem"))
  const level = peak ? (20*Math.log10(peak/32768)).toFixed(2) : "−∞"
  $("meter").textContent = level+" dBFS  ·  "+clipped+" clipped"
  $("meter").classList.toggle("error",clipped>0)
  return {header,samples}
}
function play() {
  if (player) return halt(true)
  context ??= new AudioContext()
  context.resume().catch(e=>report(e.message,true))
  const [first,end] = bounds()
  const {samples} = bounce()
  const buffer = context.createBuffer(2,end-first,rate)
  for (let ch=0; ch<2; ch++) {
    const channel = buffer.getChannelData(ch)
    for (let i=0;i<channel.length;i++) channel[i] = samples[2*i+ch]/32768
  }
  const source = context.createBufferSource()
  source.buffer = buffer
  source.loop = looping
  source.connect(context.destination)
  if (cursor<first || cursor>=end) cursor = first
  const seconds = (cursor-first)/rate
  player = {source,first,end,start:context.currentTime-seconds}
  source.start(0,seconds)
  $("play").textContent = "Ⅱ Pause"
  animate()
}
function save(parts,suffix,type="application/octet-stream") {
  const a = document.createElement("a")
  a.href = URL.createObjectURL(new Blob(parts,{type}))
  a.download = session.title+suffix
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$("play").onclick = () => safe(play)
$("home").onclick = () => seek(0)
$("cursor").onchange = () => seek(number("cursor"))
$("loop").onclick = () => {
  if (player && looping) player.start = context.currentTime-(currentFrame()-player.first)/rate
  looping = !looping
  if (player) player.source.loop = looping
  $("loop").setAttribute("aria-pressed",looping)
}
$("save").onclick = () => { save([session.packet],".slx"); unsaved = false }
$("mix").onclick = () => safe(()=>save([session.text()],".mix","text/plain"))
$("wav").onclick = () => safe(()=>{
  const {header,samples} = bounce()
  save([header,samples],(number("stem") ? "-"+session.tracks[number("stem")-1] : "")+".wav","audio/wav")
})
