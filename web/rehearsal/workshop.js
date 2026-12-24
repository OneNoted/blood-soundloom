onStop = () => {
  $("trialLabel")?.remove()
  for (const node of all($("problems"), ".audition")) node.removeAttribute("aria-pressed")
  for (const node of all($("paper"), ".trial")) node.classList.remove("trial")
}

const markLocation = ({line, column}) => all($("paper"), '[data-line="' + line + '"][data-column="' + column + '"]')

function focusIssue(place, bars) {
  $("last").value = bars.last - 1
  chooseBar(bars.first - 1, false)
  const node = markLocation(place)[0] ?? measures[place.bar - 1].node
  node.scrollIntoView({block: "center", inline: "center"})
}

function tryPitch(focus, issue, choice, option, button) {
  focus()
  startContext()
  try {
    play(perform("try", {source: written(), issue, choice}))
    make($("paper").querySelector("header"), "strong", "", option.part + " · listening to " + option.after).id = "trialLabel"
    button.setAttribute("aria-pressed", "true")
    for (const node of markLocation(option.place)) if (Number(node.dataset.key) === option.from) node.classList.add("trial")
    message(option.part + " · " + option.before + " → " + option.after + " · preview only")
  } catch (error) { diagnostic(error.message, true) }
}

function showOptions(section, issue, focus, button) {
  const list = make(section, "div", "choices")
  button.hidden = true
  try {
    const options = engine.ask("suggest", {source: written(), issue})
    if (!options.length) make(list, "p", "", "No local pitch change solves this. Try editing the rhythm or expanding a pattern.")
    options.forEach((option, i) => {
      const {part, place, before, after, remaining} = option
      const row = make(list, "div", "choice")
      make(row, "strong", "", part + " · bar " + place.bar + " / tick " + place.tick)
      make(row, "span", "", before + " → " + after + " · " + remaining + " left")
      const actions = make(row, "div", "inline")
      const hear = make(actions, "button", "audition", "▶ Try " + after)
      hear.onclick = () => tryPitch(focus, issue, i + 1, option, hear)
      make(actions, "button", "apply", "Apply").onclick = () => revise("resolve", {issue, choice: i + 1})
    })
  } catch (error) { list.textContent = error.message }
}

function workshopControls(section, issue, place, bars) {
  const focus = () => focusIssue(place, bars)
  for (const node of [...markLocation(place), measures[place.bar - 1].node]) node.classList.add("fault")
  section.querySelector(".jump").onclick = () => {
    focus()
    selectText(place.line, place.column, true)
  }
  const actions = make(section, "div", "inline")
  make(actions, "button", "hear", "▶ Hear " + bars.first + "–" + bars.last).onclick = () => safely(() => {
    focus()
    message("Written score · bars " + bars.first + "–" + bars.last)
    play()
  })
  const suggest = make(actions, "button", "suggest", "Find repairs")
  suggest.onclick = () => showOptions(section, issue, focus, suggest)
}
