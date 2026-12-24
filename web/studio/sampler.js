const edges = {sampleStart: ["Start", "start"], sampleEnd: ["End", "end"], loopStart: ["LoopStart", "loop_start"], loopEnd: ["LoopEnd", "loop_end"]}
const playbacks = ["Once", "Loop", "PingPong"]
let draft = null, shown = [0, 1], heard = null, dragged = null, ticket = 0

const sampleNote = text => $("sampleMessage").textContent = text

function stopPreview() {
  heard?.stop()
  heard = null
  $("sampleCursor").hidden = true
  $("sampleListen").textContent = "▶ Preview"
}

function showSample() {
  const {root, trim} = draft
  const looping = trim.playback !== "Once"
  $("sampleRoot").value = root
  $("sampleMode").value = playbacks.indexOf(trim.playback)
  $("sampleReverse").value = Number(trim.reversed)
  $("sampleTime").textContent = ((trim.end - trim.start) / rate).toFixed(3) + " s · " + (trim.end - trim.start) + " frames"
  for (const [id, [, name]] of Object.entries(edges)) {
    $(id).max = draft.frames
    $(id).value = trim[name]
    $(id).disabled = id.startsWith("loop") && !looping
  }
  drawSample(trim, looping)
}

function drawSample({start, end, loop_start, loop_end}, looping) {
  const canvas = $("sampleScope")
  const w = canvas.width = Math.min(2800, Math.max(50, Math.round(canvas.clientWidth * devicePixelRatio)))
  const h = canvas.height
  const ctx = canvas.getContext("2d")
  const [first, last] = shown
  const x = frame => Math.round(w * (frame - first) / (last - first))
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = "#263f49"
  ctx.fillRect(x(start), 0, x(end) - x(start), h)
  if (looping) {
    ctx.fillStyle = "#454840"
    ctx.fillRect(x(loop_start), 0, x(loop_end) - x(loop_start), h)
  }
  ctx.fillStyle = palette[row]
  const outline = engine.ask("draw_sample", {start: first, end: last, columns: w})
  for (let i = 0; i < w; i++) {
    const [low, high] = [outline[2 * i], outline[2 * i + 1]]
    ctx.fillRect(i, h / 2 - high * h / 70000, 1, Math.max(2, (high - low) * h / 70000))
  }
  const marks = [[start, 1, false], [end, -1, false]]
  if (looping) marks.push([loop_start, 1, true], [loop_end, -1, true])
  for (const [frame, side, lower] of marks) {
    ctx.fillStyle = lower ? "#ffd07f" : "#f1f8fb"
    ctx.fillRect(x(frame) - 1, 0, 2, h)
    ctx.fillRect(x(frame), lower ? h - 22 : 0, Math.max(9, w / 60) * side, 22)
  }
}

function openSample(facts, message) {
  draft = facts
  $("samplePanel").hidden = !draft
  if (!draft) return sampleNote("Choose a mono or stereo integer WAV up to five seconds long. Drop it here or use Open WAV.")
  shown = [0, draft.frames]
  $("sampleZoom").textContent = "Zoom to trim"
  $("dropSample").disabled = !lane().sampled
  sampleNote(message ?? "24 kHz · mono · " + draft.frames + " frames")
  showSample()
}

async function loadWave(file) {
  if (!file) return
  const id = ++ticket
  if (file.size > 8388608) return sampleNote("Choose a WAV under 8 MiB.")
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (id !== ticket || !$("sampler").open) return
  try {
    const facts = engine.ask("load_sample", {lane: row}, bytes)
    stopPreview()
    openSample(facts, file.name + " · 24 kHz mono · " + facts.frames + " frames")
  } catch (error) { sampleNote(error.message) }
}

function askSample(ask, fields) {
  stopPreview()
  try { draft = engine.ask(ask, fields) } catch (error) { sampleNote(error.message) }
  showSample()
}

function dragEdge(id, frame) {
  if (!Number.isInteger(frame) || frame < 0 || frame > draft.frames) return showSample()
  askSample("drag_sample", {edge: edges[id][0], frame, snap: $("sampleSnap").checked})
}

function frameAt(e) {
  const {left, width} = $("sampleScope").getBoundingClientRect()
  const fraction = Math.max(0, Math.min(1, (e.clientX - left) / width))
  return shown[0] + Math.round((shown[1] - shown[0]) * fraction)
}

function previewSample() {
  if (heard) return stopPreview()
  engine.ask("play_sample", {lane: row})
  const playing = heard = playSamples(new Int16Array(engine.file().buffer), 1, 0, false)
  const start = context.currentTime
  function track() {
    if (playing !== heard) return
    const frame = engine.ask("follow_sample", {age: Math.floor((context.currentTime - start) * rate)})
    const cursor = $("sampleCursor")
    cursor.hidden = frame < shown[0] || frame >= shown[1]
    cursor.style.left = (frame - shown[0]) * 100 / (shown[1] - shown[0]) + "%"
    requestAnimationFrame(track)
  }
  track()
  playing.onended = () => { if (heard === playing) stopPreview() }
  $("sampleListen").textContent = "■ Stop"
}

function bindScope() {
  const canvas = $("sampleScope")
  canvas.onpointerdown = e => {
    const lower = draft.trim.playback !== "Once" && e.offsetY > canvas.clientHeight / 2
    const [left, right] = lower ? ["loopStart", "loopEnd"] : ["sampleStart", "sampleEnd"]
    const frame = frameAt(e)
    const distance = id => Math.abs(draft.trim[edges[id][1]] - frame)
    dragged = distance(left) <= distance(right) ? left : right
    canvas.setPointerCapture(e.pointerId)
    dragEdge(dragged, frame)
  }
  canvas.onpointermove = e => { if (dragged) dragEdge(dragged, frameAt(e)) }
  canvas.onlostpointercapture = () => { dragged = null }
}

function bindSampler() {
  const panel = $("sampler")
  bindScope()
  choices($("sampleRoot"), pitches)
  for (const id of Object.keys(edges)) $(id).onchange = () => dragEdge(id, $(id).valueAsNumber)
  for (const id of ["sampleRoot", "sampleMode", "sampleReverse"]) {
    $(id).onchange = () => askSample("trim_sample", {
      root: number("sampleRoot"),
      trim: {...draft.trim, playback: playbacks[number("sampleMode")], reversed: number("sampleReverse") === 1},
    })
  }
  $("sampleZoom").onclick = () => {
    const whole = shown[0] === 0 && shown[1] === draft.frames
    shown = whole ? [draft.trim.start, draft.trim.end] : [0, draft.frames]
    $("sampleZoom").textContent = whole ? "Show all" : "Zoom to trim"
    showSample()
  }
  $("sampleListen").onclick = previewSample
  $("sampleWav").onclick = () => download(fileOf("bake_sample"), "soundloom.wav", "audio/wav")
  $("dropSample").onclick = () => { panel.close(); change("drop_sample", {lane: row}, "Restored synth") }
  $("applySample").onclick = () => { panel.close(); change("use_sample", {lane: row}, "Sample applied to lane " + (row + 1)) }
  $("cancelSample").onclick = () => panel.close()
  $("pickSample").onclick = () => $("sampleFile").click()
  $("sampleFile").onchange = async e => {
    await loadWave(e.target.files[0])
    e.target.value = ""
  }
  panel.ondragover = e => e.preventDefault()
  panel.ondrop = e => { e.preventDefault(); loadWave(e.dataTransfer.files[0]) }
  panel.onclose = () => { if (!panel.open) { ticket++; stopPreview() } }
  window.addEventListener("resize", () => { if (panel.open && draft) showSample() })
  $("sample").onclick = () => {
    ticket++
    stopPreview()
    $("sampleTitle").textContent = "Sample · Lane " + (row + 1)
    panel.showModal()
    openSample(engine.ask("pick_sample", {lane: row}))
  }
}
