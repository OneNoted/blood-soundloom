let rollBase = 48
let gesture = null

function rollCell(key, index) {
  return document.getElementById("key-" + key + "-" + index)
}

function openRoll() {
  const pitch = data[at()] || data[base()+3]
  rollBase = Math.max(12, Math.min(84, pitch - 11))
  $("roll").hidden = false
  $("steps").hidden = true
  $("switch").textContent = "Grid"
  renderRoll()
}

function closeRoll() {
  $("roll").hidden = true
  $("steps").hidden = false
  $("switch").textContent = "Piano roll"
}

function renderRoll() {
  const root = $("keys")
  root.replaceChildren()
  $("lower").disabled = kit() || rollBase === 12
  $("higher").disabled = kit() || rollBase === 84
  $("rollLane").value = row
  const labels = kit() ? drums : pitches
  const keys = kit() ? Object.keys(drums).map(Number).reverse() :
    Array.from({length:24}, (_, i) => rollBase + 23 - i)
  const name = document.createElement("strong")
  name.textContent = letter(pattern)
  root.append(name)
  for (let i=0;i<16;i++) {
    const n = document.createElement("span")
    n.id = "rollTick"+i
    n.textContent = two(i+1)
    root.append(n)
  }
  for (const key of keys) {
    const label = button(root, labels[key], () => audition(row, key), "Listen to " + labels[key])
    const black = labels[key].includes("♯")
    label.className = black ? "black" : "white"
    for (let index=0;index<16;index++) {
      const pad = document.createElement("button")
      pad.className = "key" + (black ? " sharp" : "") + (index%4===0 ? " barline" : "")
      pad.dataset.key = key
      pad.dataset.index = index
      pad.id = "key-"+key+"-"+index
      pad.tabIndex = -1
      pad.setAttribute("aria-label", labels[key] + ", step " + (index+1))
      root.append(pad)
    }
  }
  const unseen = []
  for (let index=0;index<16;index++) {
    const offset = cell(pattern,row,index)
    const key = data[offset]
    if (!key) continue
    const length = Number(call("visibleSteps", BigInt(pattern), BigInt(row), BigInt(index)))
    if (!rollCell(key,index)) unseen.push(labels[key])
    for (let i=0;i<length;i++) {
      const tile = rollCell(key,index+i)
      if (!tile) continue
      tile.classList.add(i ? "tail" : "onset")
      tile.dataset.from = index
      tile.style.setProperty("--vel", data[offset+1]+"%")
      if (!i && data[offset+3] > 1 && data[offset+3] <= 4) tile.textContent = "×"+data[offset+3]
      if (!i && index === step) tile.classList.add("focused")
    }
  }
  $("offscreen").textContent = unseen.length ? "Outside view: " + [...new Set(unseen)].join(", ") : ""
}

function bindRoll() {
  $("switch").onclick = () => $("roll").hidden ? openRoll() : closeRoll()
  $("lower").onclick = () => { rollBase = Math.max(12,rollBase-12); renderRoll() }
  $("higher").onclick = () => { rollBase = Math.min(84,rollBase+12); renderRoll() }
  choices($("rollLane"), Object.fromEntries(palette.map((_,i)=>[i,"Lane "+(i+1)])))
  $("rollLane").onchange = () => { row=Number($("rollLane").value); refresh(false); openRoll() }
  const root = $("keys")
  root.onpointerdown = e => {
    const pad = e.target.closest(".key")
    if (!pad || e.button !== 0) return
    e.preventDefault()
    const first = Number(pad.dataset.index)
    gesture = {
      start:first, end:first, key:Number(pad.dataset.key),
      from:pad.dataset.from === undefined ? null : Number(pad.dataset.from),
      move:e.shiftKey, id:e.pointerId
    }
    if (e.isTrusted) root.setPointerCapture(e.pointerId)
    pad.classList.add("draft")
  }
  root.onpointermove = e => {
    if (!gesture || e.pointerId!==gesture.id) return
    const next = document.elementFromPoint(e.clientX,e.clientY)?.closest(".key")
    if (!next) return
    gesture.end = Number(next.dataset.index)
    if (gesture.move) gesture.key = Number(next.dataset.key)
    root.querySelectorAll(".draft").forEach(el=>el.classList.remove("draft"))
    if (gesture.move) next.classList.add("draft")
    else for(let i=Math.min(gesture.start,gesture.end);i<=Math.max(gesture.start,gesture.end);i++)
      rollCell(gesture.key,i)?.classList.add("draft")
  }
  root.onpointercancel = () => {gesture=null; renderRoll()}
  root.onpointerup = e => {
    if (!gesture || gesture.id!==e.pointerId) return
    const {start,end,key,from,move} = gesture
    gesture = null
    if (move && from!==null) {
      step=end
      edit(()=>call("moveNote",BigInt(pattern),BigInt(row),BigInt(from),BigInt(end),key))
    } else if (start===end && from!==null) {
      step=from
      changeNote(0,0)
    } else {
      step=Math.min(start,end)
      const length = Math.abs(start-end)+1
      edit(()=>call("drawNote",BigInt(pattern),BigInt(row),BigInt(step),BigInt(length),key))
      if (!source) audition(row,key)
    }
  }
}
