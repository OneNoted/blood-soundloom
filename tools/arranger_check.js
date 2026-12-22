async function checkArrangement() {
  const expect = (condition,message) => {if (!condition) throw Error(message)}
  const digest = async ({header,samples})=>{
    const data = await new Blob([header,samples]).arrayBuffer()
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256",data))
    return Array.from(hash,x=>x.toString(16).padStart(2,"0")).join("")
  }
  expect(document.documentElement.scrollWidth<=window.innerWidth,"page overflow")
  expect(document.querySelectorAll(".clip").length===session.get(7),"missing clips")
  const original = await digest(bounce())
  $("play").click()
  expect(player && player.source.buffer.length===songEnd(),"playback")
  $("loop").click()
  expect(player.source.loop,"loop")
  $("home").click()
  expect(!player,"stop")
  seek(3011)
  $("split").click()
  expect(session.clip(selected)[2]===3011,"split")
  $("copy").click()
  const copies = session.get(7)
  $("undo").click()
  expect(session.get(7)===copies-1,"undo")
  $("redo").click()
  expect(session.get(7)===copies,"redo")
  $("delete").click()
  $("gain").value = 43
  $("details").requestSubmit()
  expect(session.clip(selected)[5]===43,"clip gain")
  $("level").value = 62
  $("pan").value = 13
  $("ride").requestSubmit()
  expect(session.points(number("lane")).some(p=>p.join()==="3011,62,13"),"automation")
  $("move").click()
  expect(session.cue(0)===3011,"cue")
  $("master").value = 71
  $("master").onchange()
  const mix = session.text()
  const after = await digest(bounce())
  expect(after!==original,"unchanged output")
  const bytes = session.packet.slice()
  load(bytes,"test")
  expect(await digest(bounce())===after,"saved session changed audio")
  const corrupt = bytes.slice()
  corrupt[0] = 0
  let rejected = false
  try { load(corrupt,"bad") } catch { rejected = true }
  expect(rejected && session.title==="test","corrupt input")
  $("stem").value = 1
  $("first").value = 101
  $("end").value = 8703
  $("range").value = "part"
  const stem = await digest(bounce())
  document.body.textContent = ["PASS",original,after,stem,btoa(String.fromCharCode(...mix))].join(" ")
}
checkArrangement().catch(e=>document.body.textContent="FAIL "+e.stack)
