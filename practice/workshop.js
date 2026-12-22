let playbackRequest = 0
onStop = ()=>{
  playbackRequest++
  $("trialLabel")?.remove()
  for (const n of all($("problems"),".audition")) n.removeAttribute("aria-pressed")
  for (const n of all($("paper"),".trial")) n.classList.remove("trial")
}
function markLocation(data) {
  const selector = '[data-line="'+data.line+'"][data-column="'+data.column+'"]'
  return all($("paper"),selector)
}
function focusIssue(issue) {
  const first = Number(issue.dataset.first)-1
  const last = Number(issue.dataset.last)-1
  $("last").value = last
  chooseBar(first,false)
  const sites = markLocation(issue.dataset)
  const node = sites[0] || measures[Number(issue.dataset.bar)-1].node
  node.scrollIntoView({block:"center",inline:"center"})
}
function trialArgs(issue,option) {
  return {issue:Number(issue.dataset.issue),choice:Number(option.choice)}
}
async function tryPitch(issue,option,button) {
  focusIssue(issue)
  startContext()
  const generation = playbackRequest
  const stamp = revision
  button.disabled = true
  try {
    const response = await request("/resolve",{source:written(),part:$("visible").value,...trialArgs(issue,option)})
    const draft = await response.json()
    if (generation!==playbackRequest || stamp!==revision) return
    const doc = new DOMParser().parseFromString(draft.page,"text/html")
    if (!doc.getElementById("plan")) throw Error("Choose a shorter exercise to hear this alternative")
    const trial = openPerformance(doc)
    for (let i=0;i<engine.part.length;i++) Object.assign(trial.part[i],engine.part[i])
    play(trial)
    const label = make($("paper").querySelector("header"),"strong",option.part+" · listening to "+option.after)
    label.id = "trialLabel"
    button.setAttribute("aria-pressed","true")
    for (const n of markLocation(option)) if (n.dataset.key===option.key) n.classList.add("trial")
    message(option.part+" · "+option.before+" → "+option.after+" · preview only")
  } catch(e) { if (stamp===revision) diagnostic(e.message,true) }
  finally { button.disabled = false }
}
async function showOptions(issue,button) {
  const stamp = revision
  button.disabled = true
  const list = make(issue,"div","","choices")
  try {
    const response = await request("/suggest",{source:written(),issue:Number(issue.dataset.issue)})
    const choices = await response.json()
    if (stamp!==revision) { button.disabled = false; list.remove(); return }
    if (!choices.length) make(list,"p","No local pitch change solves this. Try editing the rhythm or expanding a pattern.")
    for (const option of choices) {
      const row = make(list,"div","","choice")
      make(row,"strong",option.part+" · bar "+option.bar+" / tick "+option.tick)
      make(row,"span",option.before+" → "+option.after+" · "+option.remaining+" left")
      const actions = make(row,"div","","inline")
      const hear = make(actions,"button","▶ Try "+option.after,"audition")
      hear.onclick = ()=>tryPitch(issue,option,hear)
      make(actions,"button","Apply","apply").onclick = ()=>review("/resolve",trialArgs(issue,option))
    }
    button.hidden = true
  } catch(e) {
    list.textContent = e.message
    button.disabled = false
  }
}
function workshopControls(issue) {
  const {first,last,line,column,bar} = issue.dataset
  for (const node of markLocation(issue.dataset)) node.classList.add("fault")
  measures[Number(bar)-1].node.classList.add("fault")
  issue.querySelector(".jump").onclick = ()=>{
    focusIssue(issue)
    selectText(Number(line),Number(column),true)
  }
  const actions = make(issue,"div","","inline")
  make(actions,"button","▶ Hear "+first+"–"+last,"hear").onclick = ()=>safely(()=>{
    focusIssue(issue)
    message("Written score · bars "+first+"–"+last)
    play()
  })
  const suggest = make(actions,"button","Find repairs","suggest")
  suggest.onclick = ()=>showOptions(issue,suggest)
}
