let armed = false
let pending = null

function disarm() {
  pending = null
  armed = false
  $("record").setAttribute("aria-pressed", "false")
  $("record").textContent = "● Record"
}

function playKey(event) {
  if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return
  if (document.querySelector("dialog[open]") || event.target.matches?.("input,select,textarea")) return
  const pressed = event.key.toLowerCase()
  if (pressed.length !== 1) return
  const index = (kit() ? "asdfgh" : "awsedftgyhujk").indexOf(pressed)
  if (index < 0) return
  const key = kit() ? [36, 38, 39, 42, 45, 46][index] : lane().root + index
  if (key > 107) return say("Choose a lower lane key")
  event.preventDefault()
  if (armed && pending) releaseKey(pending.code)
  audition(row, key)
  if (armed && source) {
    pending = {code: event.code, lane: row, pattern, key, start: context.currentTime, frame: Math.floor(progress() * rendering.frames)}
  }
}

function releaseKey(code) {
  if (code !== pending?.code) return
  const {pattern, lane, key, start, frame} = pending
  pending = null
  const held = Math.max(1, Math.round((context.currentTime - start) * rate))
  edit("Record", {pattern, lane, rate, press: frame, release: frame + held, key, velocity: 90}, "Recorded " + pitches[key])
}

function bindKeyboard() {
  $("record").onclick = () => {
    if (armed) {
      disarm()
      return say("Recording off")
    }
    $("mode").selectedIndex = 1
    refresh()
    if (!source) play()
    armed = true
    $("record").setAttribute("aria-pressed", "true")
    $("record").textContent = "■ Finish"
    say(kit() ? "Drums · A S D F G H" : "Keys · A W S E D F T G Y H U J K")
  }
  window.addEventListener("keydown", playKey)
  window.addEventListener("keyup", event => releaseKey(event.code))
  window.addEventListener("blur", disarm)
}
