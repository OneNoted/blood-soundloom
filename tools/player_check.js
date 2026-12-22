async function checkPlayer() {
  const expect = (condition,error)=>{if (!condition) throw Error(error)}
  const digest = async ()=>{
    const {samples,header} = amplitude()
    const bytes = await new Blob([header,samples]).arrayBuffer()
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))
    return Array.from(hash,x=>x.toString(16).padStart(2,"0")).join("")
  }
  expect(document.documentElement.scrollWidth<=window.innerWidth,"layout overflow")
  const full = await digest()
  document.querySelector(".note").dispatchEvent(new MouseEvent("click",{bubbles:true}))
  expect(preview && selectedNote && cursor===0,"note preview")
  $("loop").click()
  $("play").click()
  expect(player && !preview && player.source.loop,"loop playback")
  $("back").click()
  expect(!player,"return")
  if (engine.part.length>1) {
    if (!engine.part[0].solo) document.querySelector("#parts button[title^='solo']").click()
    expect(engine.gains()[1]===0,"solo")
  }
  const solo = await digest()
  $("reset").click()
  expect(engine.gains().every(n=>n===100),"reset")
  $("first").value = 1
  $("first").onchange()
  $("last").value = 1
  $("last").onchange()
  expect(bounds()[0]>0 && bounds()[0]===cursor,"measure selection")
  const segment = await digest()
  $("count").value = 1
  $("play").click()
  expect(player.lead.buffer.length>0 && player.when>context.currentTime,"count-in")
  $("back").click()
  expect(await digest()===segment,"count-in changed export")
  $("speed").value = 50
  $("speed").oninput()
  const slow = amplitude().samples
  expect(slow.length===(bounds()[1]-bounds()[0])*engine.channels*2,"speed")
  $("click").value = 60
  $("click").oninput()
  const click = amplitude().samples
  expect(click.some((n,i)=>n!==slow[i]),"metronome")
  $("whole").click()
  expect(cursor===0 && bounds()[1]===Number(document.querySelector("main").dataset.frames),"whole")
  document.body.textContent = ["PASS",full,solo,segment].join(" ")
}
checkPlayer().catch(e=>document.body.textContent="FAIL "+e.stack)
