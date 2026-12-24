const percent = frames => frames / songEnd() * 100 + "%"
const colors = ["#6adcca", "#edac72", "#b9a2ff", "#86bcff", "#ff8c9f", "#d9df7d"]
const handles = {left: "Start", right: "End"}
const gestures = {Body: "Move", Start: "Trim left", End: "Trim right", Slip: "Slip"}

const grid = (frame, event) => snapped(Math.max(0, Math.round(frame)), event.shiftKey ? 0 : number("snap"))

function seekHere(event) {
  const {left, width} = event.currentTarget.getBoundingClientRect()
  seek(grid((event.clientX - left) * songEnd() / width, event))
}

function drawRuler(parent, width) {
  const {bpm, beats} = session.ruler
  const row = make(parent, "div", "axis")
  make(row, "div", "caption", bpm + " BPM  ·  " + beats + "/4")
  const axis = make(row, "div", "ruler")
  axis.onclick = seekHere
  const frames = beats * 60 * rate / bpm
  const skip = Math.max(1, Math.ceil(songEnd() / frames * 38 / width))
  for (let i = 0; i * frames < songEnd(); i += skip) make(axis, "span", "tick", String(i + 1)).style.left = percent(i * frames)
  session.markers.forEach(({label, frame}, i) => {
    const flag = make(axis, "button", "flag", label)
    flag.style.left = percent(frame)
    flag.onclick = event => {
      event.stopPropagation()
      $("marker").value = i
      seek(frame)
    }
  })
  return percent(frames * skip)
}

function drawStrip(parent, track, i) {
  const strip = make(parent, "div", "strip")
  const {name, level, pan, hearing} = track
  const fader = changes => edit("SetFader", {track: i, level, pan, hearing, ...changes})
  make(strip, "strong", "", name).title = name
  for (const mode of ["Mute", "Solo"]) {
    const button = make(strip, "button", "", mode[0])
    button.title = mode + " " + name
    button.setAttribute("aria-pressed", hearing === mode)
    button.onclick = () => fader({hearing: hearing === mode ? "Normal" : mode})
  }
  const controls = make(strip, "div", "faders")
  for (const [field, value, max, label] of [["level", level, 200, "Level"], ["pan", pan, 100, "Pan"]]) {
    const input = make(controls, "input")
    const display = make(controls, "output", "", String(value))
    Object.assign(input, {type: "range", min: 0, max, value, title: label + " " + name})
    input.setAttribute("aria-label", input.title)
    input.oninput = () => display.textContent = input.value
    input.onchange = () => fader({[field]: Number(input.value)})
  }
}

function drawWave(parent, clip, width) {
  const canvas = make(parent, "canvas")
  canvas.width = Math.min(4096, Math.max(1, Math.round(width)))
  canvas.height = 96
  const outline = engine.ask("outline", {clip, columns: canvas.width})
  const ctx = canvas.getContext("2d")
  ctx.fillStyle = "#132327"
  for (let i = 0; i < canvas.width; i++) {
    const low = outline[2 * i] * 46 / 32768
    const high = outline[2 * i + 1] * 46 / 32768
    ctx.fillRect(i, 48 - high, 1, 1 + high - low)
  }
}

function drawClip(lane, index, width, stack) {
  const clip = session.clips[index]
  const {name, path} = session.sources[clip.source]
  const length = clip.end - clip.start
  const button = make(lane, "button", "clip")
  button.dataset.index = index
  button.style.left = percent(clip.at)
  button.style.width = percent(length)
  button.style.top = 5 + stack * 68 + "px"
  make(button, "span", "", name + "  " + clip.gain + "%")
  button.title = name + "  " + clip.gain + "% · " + path
  button.setAttribute("aria-pressed", index === selected)
  drawWave(button, index, width * length / songEnd())
  make(button, "i", "left")
  make(button, "i", "right")
  button.onclick = event => {
    event.stopPropagation()
    if (!event.detail) selectClip(index)
  }
  button.onpointerdown = event => { if (event.button === 0) dragClip(button, index, width, event) }
}

function dragClip(button, index, width, event) {
  event.preventDefault()
  selectClip(index)
  const {track, at, start, end} = session.clips[index]
  const length = end - start
  const handle = handles[event.target.className] ?? (event.altKey ? "Slip" : "Body")
  const origin = {Body: at, Start: at, End: at + length, Slip: start}[handle]
  const target = e => grid(origin + (e.clientX - event.clientX) * songEnd() / width, e)
  const moved = e => Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) > 3
  button.setPointerCapture(event.pointerId)
  button.onpointermove = e => {
    if (!moved(e)) return
    const frame = target(e)
    const delta = frame - origin
    if (handle === "Body") button.style.transform = "translate(" + delta * width / songEnd() + "px," + (e.clientY - event.clientY) + "px)"
    if (handle === "Start") button.style.left = percent(frame)
    if (handle === "Start" || handle === "End") button.style.width = percent(length + (handle === "Start" ? -delta : delta))
    report(gestures[handle] + " to frame " + frame)
  }
  button.onpointercancel = drawBoard
  button.onpointerup = e => {
    button.onpointermove = null
    if (!moved(e)) return drawBoard()
    const lane = all(document, ".lane").findIndex(node => {
      const {top, bottom} = node.getBoundingClientRect()
      return e.clientY >= top && e.clientY < bottom
    })
    edit("Drag", {clip: index, handle, track: lane < 0 ? track : lane, frame: target(e)})
  }
}

function drawRide(lane, ride, width) {
  if (!ride.length) return
  const canvas = make(lane, "canvas", "ride")
  canvas.width = Math.min(8000, Math.ceil(width))
  canvas.height = lane.offsetHeight * 2
  const ctx = canvas.getContext("2d")
  ctx.lineWidth = 3
  ctx.strokeStyle = ctx.fillStyle = "#fff4b1"
  ctx.shadowColor = "#1f2226"
  ctx.shadowBlur = 3
  ctx.beginPath()
  for (const {at, level} of ride) {
    const x = at * canvas.width / songEnd()
    const y = (1 - level / 200) * (canvas.height - 12) + 6
    ctx.lineTo(x, y)
    ctx.fillRect(x - 2, y - 4, 5, 8)
  }
  ctx.stroke()
}

function drawTrack(board, track, i, width, bar) {
  const row = make(board, "div", "track")
  row.style.setProperty("--color", colors[i % colors.length])
  drawStrip(row, track, i)
  const lane = make(row, "div", "lane")
  lane.style.backgroundSize = bar + " 100%"
  lane.onclick = seekHere
  const clips = session.clips.map((clip, index) => ({...clip, index})).filter(clip => clip.track === i)
  const ends = []
  for (const clip of clips.sort((a, b) => a.at - b.at)) {
    const free = ends.findIndex(last => last <= clip.at)
    const stack = free < 0 ? ends.length : free
    ends[stack] = clipEnd(clip)
    drawClip(lane, clip.index, width, stack)
  }
  lane.style.height = Math.max(1, ends.length) * 68 + 8 + "px"
  drawRide(lane, track.ride, width)
}

function drawBoard() {
  const board = $("board")
  const width = Math.max(420, (board.parentNode.clientWidth - 186) * number("zoom"))
  board.replaceChildren()
  board.style.width = width + 186 + "px"
  const bar = drawRuler(board, width)
  session.tracks.forEach((track, i) => drawTrack(board, track, i, width, bar))
  const overlay = make(board, "div", "overlay")
  const [first, end] = bounds()
  make(overlay, "div", "shade").style.width = percent(first)
  make(overlay, "div", "shade last").style.width = percent(songEnd() - end)
  make(overlay, "div").id = "head"
  drawHead(player ? currentFrame() : cursor)
}
