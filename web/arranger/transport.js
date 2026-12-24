let context, player, cursor = 0, selected = 0, looping = false
const bounds = () => $("range").value === "all" ? [0, songEnd()] : [number("first"), number("end")]

function timeText(frame) {
  const ms = Math.floor(frame / 24)
  const pad = x => String(x).padStart(2, "0")
  return pad(Math.floor(ms / 60000)) + ":" + pad(Math.floor(ms / 1000) % 60) + "." + String(ms % 1000).padStart(3, "0")
}

function report(message, error = false) {
  $("status").textContent = message
  $("status").classList.toggle("error", error)
}

function safe(action) {
  try { return action() } catch (error) { report(error.message, true) }
}

function drawHead(frame) {
  $("time").textContent = timeText(frame)
  $("head").style.left = percent(frame)
  if (document.activeElement !== $("cursor")) $("cursor").value = frame
}

function halt(pause = false) {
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
  cursor = Math.min(songEnd(), Math.max(0, Math.round(frame)))
  drawHead(cursor)
  $("cursor").value = cursor
}

function currentFrame() {
  const {start, first, end} = player
  const head = Math.max(0, Math.floor((context.currentTime - start) * rate))
  return looping ? first + head % (end - first) : Math.min(end, first + head)
}

function animate() {
  if (!player) return
  const frame = currentFrame()
  if (frame >= player.end) return halt()
  drawHead(frame)
  player.animation = requestAnimationFrame(animate)
}

function bounce() {
  const sounding = render(...bounds(), number("stem"))
  $("meter").textContent = decibels(sounding.peak) + " dBFS  ·  " + sounding.clipped + " clipped"
  $("meter").classList.toggle("error", sounding.clipped > 0)
  return sounding
}

function play() {
  if (player) return halt(true)
  context ??= new AudioContext()
  context.resume().catch(error => report(error.message, true))
  const [first, end] = bounds()
  const source = sound(context, bounce().samples, 2, rate)
  source.loop = looping
  if (cursor < first || cursor >= end) cursor = first
  const seconds = (cursor - first) / rate
  player = {source, first, end, start: context.currentTime - seconds}
  source.start(0, seconds)
  $("play").textContent = "Ⅱ Pause"
  animate()
}

$("play").onclick = () => safe(play)
$("home").onclick = () => seek(0)
$("cursor").onchange = () => seek(number("cursor"))
$("loop").onclick = () => {
  if (player && looping) player.start = context.currentTime - (currentFrame() - player.first) / rate
  looping = !looping
  if (player) player.source.loop = looping
  $("loop").setAttribute("aria-pressed", looping)
}
$("save").onclick = () => { download(fileOf("save"), title + ".slx"); unsaved = false }
$("mix").onclick = () => safe(() => download(fileOf("text"), title + ".mix", "text/plain"))
$("wav").onclick = () => safe(() => {
  const stem = number("stem")
  download(bounce().wav, title + (stem ? "-" + session.tracks[stem - 1].name : "") + ".wav", "audio/wav")
})
