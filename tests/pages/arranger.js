expect(document.documentElement.scrollWidth<=window.innerWidth,"page overflow")
expect(document.querySelectorAll(".clip").length===session.clips.length,"missing clips")
const original = bounce().wav
$("play").click()
expect(player && player.source.buffer.length===songEnd(),"playback")
$("loop").click()
expect(player.source.loop,"loop")
$("home").click()
expect(!player,"stop")
seek(3011)
$("split").click()
expect(session.clips[selected].at === 3011,"split")
$("copy").click()
const copies = session.clips.length
$("undo").click()
expect(session.clips.length===copies-1,"undo")
$("redo").click()
expect(session.clips.length===copies,"redo")
$("delete").click()
$("gain").value = 43
$("details").requestSubmit()
expect(session.clips[selected].gain === 43,"clip gain")
$("level").value = 62
$("pan").value = 13
$("ride").requestSubmit()
expect(session.tracks[number("lane")].ride.some(({at, level, pan}) => at === 3011 && level === 62 && pan === 13),"automation")
$("move").click()
expect(session.markers[0].frame === 3011,"cue")
$("master").value = 71
$("master").onchange()
const text = fileOf("text")
const after = bounce().wav
expect(!same(after, original),"unchanged output")
const bytes = fileOf("save")
load(bytes,"test")
expect(same(bounce().wav, after),"saved session changed audio")
const corrupt = bytes.slice()
corrupt[0] = 0
let rejected = false
try { load(corrupt,"bad") } catch { rejected = true }
expect(rejected && title === "test","corrupt input")
$("stem").value = 1
$("first").value = 101
$("end").value = 8703
$("range").value = "part"
const stem = bounce().wav
return {before: original, after, stem, text}
