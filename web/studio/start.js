const project = $("project").textContent
if (project) {
  engine.ask("open", {}, unpacked(project))
  view = {...engine.ask("look"), undo: false}
}
configure()
makeGrid()
bindRoll()
bindKeyboard()
bindSampler()
bind()
refresh()
say(project ? "Session loaded" : "Demo · Low tide")
progressLoop()
