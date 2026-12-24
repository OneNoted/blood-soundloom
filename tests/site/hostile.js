const EVIL = `<img src=x onerror="document.documentElement.dataset.pwned=1">`
const packed = text => btoa(Array.from(new TextEncoder().encode(text), byte => String.fromCharCode(byte)).join("")).replaceAll("+", "-").replaceAll("/", "_")
const pause = () => new Promise(done => setTimeout(done, 150))
const lines = await (await fetch("tunes/lantern-waltz.staff")).text()
const texts = [
  lines, EVIL, "", "\n\n", "part\n| ", "part A\n| C4", "| C4\n| C4", `; ${EVIL}\n${lines}`, lines.replace("Air", EVIL), lines.replace("chords Dm7", "chords " + EVIL),
  lines.replace("F major", "F " + EVIL), lines.replace("meter 3/4", "meter " + EVIL), lines.replace("| A4:12", `| ${EVIL}:12`), lines.replaceAll("willow", EVIL),
  lines.replaceAll("Air", "constructor"), lines.replaceAll("\n", "\r\n"), lines.replaceAll("| ", "   | "), lines.replaceAll("Keys", "Air"), lines + "| C4", lines.replace("meter 3/4", "meter 1/32"),
  ...Array.from(lines.split("\n"), (_, i, all = lines.split("\n")) => all.filter((_, j) => i !== j).join("\n")),
]
addEventListener("error", event => { document.documentElement.dataset.broken ??= event.error?.stack + location.hash })
addEventListener("unhandledrejection", event => { document.documentElement.dataset.broken ??= event.reason?.stack + location.hash })
await pause()
document.getElementById("paper").setPointerCapture = () => {}
for (const text of texts) {
  for (const name of [EVIL, "constructor"]) {
    location.hash = `name=${encodeURIComponent(name)}&score=${packed(text)}`
    await pause()
    for (const note of document.querySelectorAll("#paper .note")) note.dispatchEvent(new PointerEvent("pointerdown", {bubbles: true, pointerId: 1}))
    for (const button of document.querySelectorAll("#offers button, #undo, #reset")) button.click()
    for (const input of [...document.querySelectorAll(".loom .field input")].slice(0, 12)) {
      input.value += EVIL
      input.dispatchEvent(new Event("input", {bubbles: true}))
    }
  }
}
location.hash = "name=x&score=%%%"
await pause()
expect(!document.querySelector("img[src=x]") && !document.documentElement.dataset.pwned, "foreign code ran")
expect(!document.documentElement.dataset.broken, document.documentElement.dataset.broken)
