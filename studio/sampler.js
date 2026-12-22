function bindSampler() {
  const panel = $("sampler")
  const canvas = $("sampleScope")
  const bounds = ["sampleStart", "sampleEnd", "loopStart", "loopEnd"]
  const message = text => $("sampleMessage").textContent = text
  const draft = new Uint8Array(wasm.memory.buffer, draftAddress, bankCapacity)
  const view = new DataView(wasm.memory.buffer, draftAddress, bankCapacity)
  let length, index, audioSource, dragging, windowStart, windowEnd, ticket = 0

  const args = () => [draftAddress, length, BigInt(row)]
  const read = offset => view.getUint32(index + offset, true)
  const points = () => bounds.map((_, i) => read(8 + i * 4))

  function stopPreview() {
    audioSource?.stop()
    audioSource = null
    $("sampleCursor").hidden = true
    $("sampleListen").textContent = "▶ Preview"
  }

  function display() {
    const [first, end, a, b] = points()
    const looping = draft[index + 1] !== 0
    $("sampleRoot").value = draft[index]
    $("sampleMode").value = draft[index + 1]
    $("sampleReverse").value = draft[index + 2]
    $("sampleTime").textContent = ((end - first) / rate).toFixed(3) + " s · " + (end - first) + " frames"
    bounds.forEach((name, i) => {
      $(name).max = read(4)
      $(name).value = [first, end, a, b][i]
      $(name).disabled = i > 1 && !looping
    })
    const w = canvas.width = Math.min(2800, Math.max(50, Math.round(canvas.clientWidth * devicePixelRatio)))
    const h = canvas.height
    const ctx = canvas.getContext("2d")
    const x = t => Math.round(w * (t - windowStart) / (windowEnd - windowStart))
    if (!wasm.sampleColumns(...args(), BigInt(windowStart), BigInt(windowEnd), scratch, w * 2)) return
    const columns = new Int32Array(wasm.memory.buffer, scratch, w * 2)
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = "#263f49"
    ctx.fillRect(x(first), 0, x(end) - x(first), h)
    if (looping) {
      ctx.fillStyle = "#454840"
      ctx.fillRect(x(a), 0, x(b) - x(a), h)
    }
    ctx.fillStyle = palette[row]
    for (let i=0; i<w; i++) {
      const high = columns[2*i+1], low = columns[2*i]
      ctx.fillRect(i, h/2 - high*h/70000, 1, Math.max(2, (high-low)*h/70000))
    }
    for (const [frame, side, lower] of [[first,1,false],[end,-1,false],[a,1,true],[b,-1,true]]) {
      if (lower && !looping) continue
      ctx.fillStyle = lower ? "#ffd07f" : "#f1f8fb"
      ctx.fillRect(x(frame) - 1, 0, 2, h)
      ctx.fillRect(x(frame), lower ? h-22 : 0, Math.max(9, w / 60) * side, 22)
    }
  }

  function showDraft() {
    index = Number(wasm.sampleSlot(...args()))
    $("samplePanel").hidden = !index
    if (!index) return message("Choose a mono or stereo integer WAV up to five seconds long. Drop it here or use Open WAV.")
    windowStart = 0
    windowEnd = read(4)
    $("sampleZoom").textContent = "Zoom to trim"
    $("dropSample").disabled = !samplePos(row)
    message("24 kHz · mono · " + windowEnd + " frames")
    display()
  }

  async function loadWave(file) {
    if (!file) return
    const id = ++ticket
    if (file.size > 8388608) return message("Choose a WAV under 8 MiB.")
    try {
      const buffer = new Uint8Array(await file.arrayBuffer())
      if (id !== ticket || !panel.open) return
      new Uint8Array(wasm.memory.buffer, scratch, buffer.length).set(buffer)
      const taps = scratch + 8388608
      const work = taps + 66000 * 8
      const bytes = work + 120000 * 8
      const n = Number(wasm.importSample(scratch, buffer.length, ...bankArgs(), BigInt(row), data[base()+3],
        taps, 66000, planeAddress, 960400, work, 120000, bytes, 240000, draftAddress, bankCapacity))
      const errors = ["", "Incomplete WAV file", "Choose integer PCM, mono or stereo", "Trim the recording to five seconds", "Check WAV tuning or loop points", "Insufficient sample space"]
      if (n < 196) return message(errors[n] || "Cannot import this recording")
      stopPreview()
      length = n
      showDraft()
      message(file.name + " · 24 kHz mono · " + read(4) + " frames")
    } catch { message("Could not read the WAV file") }
  }

  function move(field, value) {
    stopPreview()
    if (!Number.isInteger(value) || value < 0 || value > read(4)) return display()
    wasm.moveBoundary(...args(), BigInt(field), BigInt(value), $("sampleSnap").checked)
    display()
  }

  function position(e) {
    const r = canvas.getBoundingClientRect()
    const fraction = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))
    return windowStart + Math.round((windowEnd - windowStart) * fraction)
  }

  canvas.onpointerdown = e => {
    const i = draft[index+1] && e.offsetY > canvas.clientHeight/2 ? 2 : 0
    const marks = points(), time = position(e)
    dragging = Math.abs(marks[i] - time) <= Math.abs(marks[i+1] - time) ? i : i+1
    canvas.setPointerCapture(e.pointerId)
    move(dragging, time)
  }
  canvas.onpointermove = e => { if (dragging != null) move(dragging, position(e)) }
  canvas.onlostpointercapture = () => { dragging = null }
  bounds.forEach((name, i) => $(name).onchange = () => move(i, $(name).valueAsNumber))
  choices($("sampleRoot"), pitches)
  for (const id of ["sampleRoot","sampleMode","sampleReverse"]) {
    $(id).onchange = () => {
      stopPreview()
      const controls = ["sampleRoot","sampleMode","sampleReverse"].map(name => Number($(name).value))
      if (!wasm.sampleEdit(...args(), ...controls, ...points().map(BigInt))) message("Ping-pong needs at least two loop frames.")
      display()
    }
  }
  $("sampleZoom").onclick = () => {
    const zoom = windowStart === 0 && windowEnd === read(4)
    windowStart = zoom ? read(8) : 0
    windowEnd = zoom ? read(12) : read(4)
    $("sampleZoom").textContent = zoom ? "Show all" : "Zoom to trim"
    display()
  }
  $("sampleListen").onclick = () => {
    if (audioSource) return stopPreview()
    const frames = draft[index + 1] ? rate * 5 : read(12) - read(8)
    if (!call("previewKit", draftAddress, length, BigInt(row), draft[index], BigInt(rate), scratch, frames)) {
      return message("Use a root note supported by this lane.")
    }
    audioSource = playSamples(new Int32Array(wasm.memory.buffer, scratch, frames), 1, 0, false)
    const playing = audioSource
    const start = context.currentTime
    function track() {
      if (playing !== audioSource) return
      const elapsed = Math.floor((context.currentTime - start) * rate)
      const location = Number(wasm.sampleCursor(...args(), BigInt(elapsed)))
      const cursor = $("sampleCursor")
      cursor.hidden = location < windowStart || location >= windowEnd
      cursor.style.left = (location - windowStart) * 100 / (windowEnd - windowStart) + "%"
      requestAnimationFrame(track)
    }
    track()
    playing.onended = () => { if (audioSource === playing) stopPreview() }
    $("sampleListen").textContent = "■ Stop"
  }
  $("sampleWav").onclick = () => {
    const n = Number(wasm.bakeSample(...args(), scratch, 240112))
    if (n) download(new Uint8Array(wasm.memory.buffer, scratch, n).slice(), "wav", "audio/wav")
  }
  $("dropSample").onclick = () => {
    const n = Number(wasm.replaceSample(...bankArgs(), BigInt(row), scratch, 0, 0, draftAddress, bankCapacity))
    if (!n) return
    panel.close()
    edit(() => installBank(draft.slice(0, n === 196 ? 0 : n)), "Restored synth")
  }
  $("applySample").onclick = () => {
    panel.close()
    edit(() => installBank(draft.slice(0, length)), "Sample applied to lane " + (row+1))
  }
  $("cancelSample").onclick = () => panel.close()
  $("pickSample").onclick = () => $("sampleFile").click()
  $("sampleFile").onchange = e => {
    const file = e.target.files[0]
    e.target.value = ""
    return loadWave(file)
  }
  panel.ondragover = e => e.preventDefault()
  panel.ondrop = e => { e.preventDefault(); loadWave(e.dataTransfer.files[0]) }
  panel.onclose = () => { if (!panel.open) { ticket++; stopPreview() } }
  window.addEventListener("resize", () => { if (panel.open && index) display() })
  $("sample").onclick = () => {
    ticket++
    stopPreview()
    $("sampleTitle").textContent = "Sample · Lane " + (row+1)
    draft.set(sampleBank)
    length = sampleBank.length
    panel.showModal()
    showDraft()
  }
}
