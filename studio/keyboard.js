let armed = false
let pending

function disarm() {
  pending = null
  armed = false
  $("record").setAttribute("aria-pressed","false")
  $("record").textContent = "● Record"
}

function playKey(event) {
  if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return
  if (document.querySelector("dialog[open]") || event.target.matches?.("input,select,textarea")) return
  const key = event.key.toLowerCase()
  if (key.length !== 1) return
  const index = (kit() ? "asdfgh" : "awsedftgyhujk").indexOf(key)
  if (index < 0) return
  const pitch = kit() ? [36,38,39,42,45,46][index] : data[base()+3] + index
  if (pitch > 107) return say("Choose a lower lane key")
  event.preventDefault()
  if (armed && pending) releaseKey(pending.code)
  audition(row,pitch)
  if (armed && source) {
    pending = {
      code: event.code, row, pattern, pitch, start: context.currentTime,
      frame: Math.floor(progress()*frames)
    }
  }
}

function releaseKey(code) {
  if (!pending || code !== pending.code) return
  const take = pending
  pending = null
  const duration = Math.max(1,Math.round((context.currentTime - take.start)*rate))
  const start = BigInt(take.frame)
  const end = BigInt(take.frame + duration)
  edit(()=>call("capture",BigInt(take.pattern),BigInt(take.row),BigInt(rate),start,end,take.pitch,90),
       "Recorded " + (pitches[take.pitch] || take.pitch))
}

function bindKeyboard() {
  $("record").onclick = () => {
    if (armed) {
      disarm()
      say("Recording off")
      return
    }
    $("mode").selectedIndex = 1
    refresh()
    if (!source) play()
    armed = true
    $("record").setAttribute("aria-pressed","true")
    $("record").textContent = "■ Finish"
    say(kit() ? "Drums · A S D F G H" : "Keys · A W S E D F T G Y H U J K")
  }
  window.addEventListener("keydown",playKey)
  window.addEventListener("keyup",event=>releaseKey(event.code))
  window.addEventListener("blur",disarm)
}
