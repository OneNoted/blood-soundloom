async function checkEditor() {
  const expect = (condition,error)=>{if (!condition) throw Error(error+" · "+$("diagnosis").textContent)}
  const press = async node=>{
    expect(node && !node.disabled,"button unavailable")
    node.click()
    await lastReview
  }
  const pick = async name=>{
    baseline = written()
    $("library").value = name
    $("library").onchange()
    await lastReview
  }
  await startup
  await lastReview
  expect(reviewed && engine.part.length===2,"start")
  expect(document.documentElement.scrollWidth<=window.innerWidth,"layout overflow")
  const original = written()
  await refreshKeys()
  expect($("keyRows").children.length===2 && $("targetKey").options.length===12,"available keys")
  $("targetKey").value = "F"
  paintKeys()
  expect($("applyKey").disabled && $("keyStatus").textContent.includes("Reed"),"blocked range")
  $("targetKey").value = "D"
  paintKeys()
  await press($("applyKey"))
  expect(reviewed && written().includes("key D major"),"change key")
  await press($("undo"))
  expect(reviewed && written()===original,"undo key")
  const note = document.querySelector(".note")
  note.dispatchEvent(new MouseEvent("click",{bubbles:true}))
  expect(selected && selected.key===64 && !source.hidden,"select")
  $("velocity").value = 60
  await press(document.querySelector("[data-edit=velocity]"))
  expect(reviewed && written().includes("E4:12!60"),"change")
  await press($("undo"))
  expect(reviewed && written()===original,"undo")
  await press($("redo"))
  expect(reviewed && written().includes("E4:12!60"),"redo")
  await pick("Exercise · Pitch and meter")
  expect(!reviewed && $("play").disabled && all($("problems"),".issue").length===4,"broken staff")
  $("problems").querySelector(".jump").click()
  expect(written().slice(source.selectionStart,source.selectionEnd)==="C#5:12","jump")
  for (const action of ["borrow","fill","remove","pitch"]) {
    await press(document.querySelector(".fix[data-action="+action+"]"))
  }
  expect(reviewed && !document.querySelector(".issue"),"apply repairs")
  $("play").click()
  expect(player && player.source.buffer.length>1000,"repaired playback")
  $("back").click()
  await pick("Copper Steps")
  document.querySelector(".note[data-pattern='1']").dispatchEvent(new MouseEvent("click",{bubbles:true}))
  expect(!$("unfold").hidden,"pattern")
  await press($("unfold"))
  expect(reviewed && !$("selection").hidden,"local expansion")
  const rest = document.querySelector(".event:not([data-rest-line='0']) .rest")
  rest.dispatchEvent(new MouseEvent("click",{bubbles:true}))
  expect(selected && selected.key===0,"select rest")
  await pick("Late Light")
  const held = document.querySelector(".event[data-held='1'] .note[data-part='0']")
  held.dispatchEvent(new MouseEvent("click",{bubbles:true}))
  const originalTie = written()
  expect(!$("locateAttack").hidden && $("pitch").closest(".inline").hidden,"select continuation")
  await press($("locateAttack"))
  expect(selected.line===Number(held.dataset.line)-1,"find attack")
  held.dispatchEvent(new MouseEvent("click",{bubbles:true}))
  await press(document.querySelector("[data-edit=detach]"))
  expect(reviewed && written()!==originalTie && !document.querySelector("[data-edit=tie]").hidden,"reattack")
  await press(document.querySelector("[data-edit=tie]"))
  expect(reviewed && written()===originalTie,"reconnect")
  $("duration").value = 12
  await press(document.querySelector("[data-edit=divide]"))
  expect(reviewed && written().includes("~:12 ~:12"),"split tied value")
  await pick("High Wire")
  $("keyPolicy").value = "fit"
  await refreshKeys()
  $("targetKey").value = "D"
  paintKeys()
  expect([...$("keyRows").rows].map(r=>r.cells[2].textContent).join(",")==="-10,-10,+2","fitted registers")
  await press($("applyKey"))
  expect(reviewed && written().includes("chords D/F#"),"transposed chart")
  await pick("Cloister template")
  expect(!reviewed,"template became playable")
  await press($("voice"))
  expect(reviewed && engine.part.length===5 && written().includes("?C#5:24"),"voice")
  $("visible").value = "Bass"
  $("visible").onchange()
  await lastReview
  expect(reviewed && engine.gains()[1]===0 && engine.gains()[0]===100,"single part")
  const xml = await request("/musicxml",{source:written(),part:"Bass"})
  const xmlPage = new DOMParser().parseFromString(await xml.text(),"application/xml")
  expect(xmlPage.querySelectorAll("part").length===1 && xmlPage.querySelector("part-name").textContent==="Bass","single part XML")
  const midi = await request("/midi",{source:written()})
  expect((await midi.blob()).size>100,"midi")
  const file = await request("/player",{source:written(),part:"Bass"})
  const page = await file.text()
  expect(page.includes("id='plan'") && !page.includes("id=\"editor\""),"offline player")
  baseline = written()
  const imported = new File([new XMLSerializer().serializeToString(xmlPage)],"My bass.musicxml")
  await $("open").onchange({target:{files:[imported]}})
  await lastReview
  expect(reviewed && engine.part.length===1 && title==="My bass","reopen single part MusicXML")
  const retained = written()
  await $("open").onchange({target:{files:[new File(["<score-timewise/>"],"bad.xml")]}})
  expect($("diagnosis").classList.contains("error") && written()===retained && reviewed,"keep prior score")
  await pick("Workshop · Lantern Waltz")
  const exports = ["midi","musicxml","print","playerFile","wav"]
  const draft = written()
  expect(reviewed && draftPlayback && !$("play").disabled && exports.every(id=>$(id).disabled),"draft transport")
  expect($("draftFlag") && document.querySelector(".note.fault") && document.querySelector(".chord.fault"),"marked problems")
  engine.part[1].level = 41
  for (const [left,choice,first,last] of [[5,1,1,2],[3,0,6,8],[1,0,17,19]]) {
    const issues = all($("problems"),".issue")
    expect(issues.length===left,"issue count")
    const issue = issues[0]
    const before = written()
    issue.querySelector(".hear").click()
    expect(player && num("first")===first-1 && num("last")===last-1,"hear the surrounding bars")
    const heard = player.source.buffer.getChannelData(0).slice()
    stop()
    await issue.querySelector(".suggest").onclick()
    const row = all(issue,".choice")[choice]
    expect(row,issue.textContent)
    await row.querySelector(".audition").onclick()
    expect(player && $("trialLabel") && written()===before,"preview keeps source")
    const alternative = player.source.buffer.getChannelData(0).slice()
    expect(heard.length===alternative.length && heard.some((x,i)=>x!==alternative[i]),"audible change")
    await press(row.querySelector(".apply"))
    expect(reviewed && written()!==before && engine.part[1].level===41,"apply and keep mix")
    $("play").click()
    expect(player && player.source.buffer.getChannelData(0).every((x,i)=>x===alternative[i]),"trial audio matches saved arrangement")
    stop()
  }
  expect(written()===library["Lantern Waltz"] && !$("draftFlag") && exports.every(id=>!$(id).disabled),"verified edition")
  await press($("undo"))
  expect(draftPlayback && $("wav").disabled && written()!==draft,"undo final pitch")
  await press($("redo"))
  expect(written()===library["Lantern Waltz"] && !draftPlayback,"redo final pitch")
  document.body.textContent = "PASS editor"
}
checkEditor().catch(e=>{document.body.textContent="FAIL "+e.stack})
