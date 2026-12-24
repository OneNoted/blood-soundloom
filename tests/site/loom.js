const $ = id => document.getElementById(id)
const until = async (ready, what) => {
  for (let i = 0; i < 300; i++) {
    if (ready()) return
    await new Promise(done => setTimeout(done, 20))
  }
  throw Error("waited in vain for " + what)
}
const said = pattern => until(() => pattern.test($("message").textContent), pattern)
const bar = number => document.querySelectorAll("#lines .bar input")[number]
const type = (input, words) => {
  input.value = words
  input.dispatchEvent(new Event("input", {bubbles: true}))
}
const saved = []
const {createObjectURL} = URL
URL.createObjectURL = blob => {
  saved.push(blob)
  return createObjectURL(blob)
}
HTMLAnchorElement.prototype.click = () => {}
const save = async kind => {
  document.querySelector(`[data-save="${kind}"]`).click()
  return new Uint8Array(await saved.at(-1).arrayBuffer())
}
const drag = (note, distance) => {
  const {x, y} = note.querySelector("ellipse").getBoundingClientRect()
  const at = {bubbles: true, cancelable: true, pointerId: 1, clientX: x}
  $("paper").setPointerCapture = () => {}
  note.dispatchEvent(new PointerEvent("pointerdown", {...at, clientY: y}))
  $("paper").dispatchEvent(new PointerEvent("pointermove", {...at, clientY: y + distance}))
  $("paper").dispatchEvent(new PointerEvent("pointerup", {...at, clientY: y + distance}))
}
const press = key => document.activeElement.dispatchEvent(new KeyboardEvent("keydown", {key, bubbles: true, cancelable: true}))

expect(document.querySelectorAll("#paper .note").length === 32 && bar(0).value.startsWith("E4:12"), "the score is there before the engine")
await said(/4 bars, no mistakes/)
expect(document.documentElement.scrollWidth <= innerWidth, "the page scrolls sideways")

type(bar(0), "E4:12 F4:12 B4 A4 G4")
expect(document.querySelectorAll("#paper .note")[2].dataset.name === "B4", "typing moves a note")
type(bar(0), "E4:12 F4:12 B4 A4 H")
expect(/unknown pitch/.test($("message").textContent) && $("paper").classList.contains("stale") && document.querySelector(".bar.fault"), "a typing error is shown")
$("undo").click()
expect(bar(0).value === "E4:12 F4:12 G4 A4 G4", "undo")

type(bar(1), "")
expect(/^Reed bar 2 tick 0: expected 96 ticks, found 0/.test($("message").textContent) && $("offers").children[0].textContent === "Fill with rest", "an empty bar can be filled")
$("offers").children[0].click()
expect(bar(1).value.trim() === "-:96" && /no mistakes/.test($("message").textContent), "an empty bar is filled with a rest")
$("undo").click()
$("undo").click()
expect(bar(1).value.startsWith("F4:36"), "undo brings the bar back")
type($("prelude").querySelector("input"), "tempo 9")
expect($("message").textContent === "9 outside 30..300", "a message has no number of a line that nobody sees")
$("reset").click()

const gap = 5 * Number(getComputedStyle($("sheet")).getPropertyValue("--s"))
drag(document.querySelectorAll("#paper .note")[2], -2 * gap)
expect(bar(0).value === "E4:12 F4:12 B4 A4 G4", "dragging writes the text")
drag(document.querySelectorAll("#paper .note")[2], -40 * gap)
expect(bar(0).value === "E4:12 F4:12 E5 A4 G4", "a note stops at the end of the range")
drag(document.querySelectorAll("#paper .note")[2], -3 * gap)
expect(bar(0).value === "E4:12 F4:12 E5 A4 G4" && /outside C4..E5/.test($("message").textContent), "the range is a fence")
$("reset").click()
document.querySelector("#paper .note").focus()
press("ArrowRight")
press("ArrowDown")
expect(bar(0).value === "E4:12 E4:12 G4 A4 G4" && document.activeElement.dataset.name === "E4", "the arrow keys move a note")

$("reset").click()
const [, , wrong] = $("tries").children
wrong.click()
expect($("offers").children.length === 2 && document.querySelector('[data-save="wav"]').disabled, "a wrong note offers two repairs")
$("offers").children[1].click()
expect(bar(1).value.startsWith("?F#4:36") && /no mistakes/.test($("message").textContent), "a repair is taken")

$("play").click()
await until(() => document.querySelector(".event.sounding") && document.querySelector(".words .on"), "the notes to light up")
type($("prelude").querySelector("input"), "tempo 150")
await new Promise(done => setTimeout(done, 200))
expect("on" in $("play").dataset && !$("head").hidden, "it plays on through a change")
$("play").click()
await until(() => !document.querySelector(".sounding"), "the end of the sound")

document.querySelector('[data-tune="copper-steps"]').click()
await until(() => bar(4).value === "@home", "Copper Steps")
document.querySelectorAll('#paper [data-pattern="1"]')[0].dispatchEvent(new PointerEvent("pointerdown", {bubbles: true, pointerId: 1}))
$("offers").children[0].click()
expect(bar(4).value === "D3:12 A3:12 D4:12 A3:12 F3:12 A3:12", "a pattern is written out")
const text = new TextDecoder().decode(await save("staff"))
expect((await save("mid")).length > 200 && (await save("musicxml")).length > 2000, "MIDI and MusicXML")
expect($("edit").href.includes("/editor/#name=Copper%20Steps&score="), "the editor gets the score")
return {text, sound: await save("wav")}
