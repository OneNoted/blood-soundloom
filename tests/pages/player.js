expect(document.body.classList.contains("hide-editor"), "player without editor")
expect(document.documentElement.scrollWidth<=window.innerWidth,"layout overflow")
const full = perform().wav
document.querySelector(".note").dispatchEvent(new MouseEvent("click",{bubbles:true}))
expect(preview && selectedNote && cursor===0,"note preview")
$("loop").click()
$("play").click()
expect(player && !preview && player.source.loop,"loop playback")
$("back").click()
expect(!player,"return")
if (score.parts.length>1) {
  if (!score.parts[0].solo) document.querySelector("#parts button[title^='solo']").click()
  expect(gains()[1]===0,"solo")
}
const solo = perform().wav
$("reset").click()
expect(gains().every(n=>n===100),"reset")
$("first").value = 1
$("first").onchange()
$("last").value = 1
$("last").onchange()
expect(bounds()[0]>0 && bounds()[0]===cursor,"measure selection")
const segment = perform().wav
$("count").value = 1
$("play").click()
expect(player.lead.buffer.length>0 && player.when>context.currentTime,"count-in")
$("back").click()
expect(same(perform().wav, segment),"count-in changed export")
$("speed").value = 50
$("speed").oninput()
const slow = perform().samples
expect(slow.length===(bounds()[1]-bounds()[0])*score.channels*2,"speed")
$("click").value = 60
$("click").oninput()
const click = perform().samples
expect(click.some((n,i)=>n!==slow[i]),"metronome")
$("whole").click()
expect(cursor===0 && bounds()[1]===Number(document.querySelector("main").dataset.frames),"whole")
return {full, solo, segment}
