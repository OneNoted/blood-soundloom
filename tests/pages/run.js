import {mkdtemp, readFile, rm, writeFile} from "node:fs/promises"
import {tmpdir} from "node:os"
import {join} from "node:path"

const root = join(import.meta.dir, "../..")
const program = join(root, "build/soundloom")
const chromium = process.env.CHROMIUM ?? "chromium"
const folder = await mkdtemp(join(tmpdir(), "pages-"))
const at = name => join(folder, name)
const example = name => join(root, "examples", name)

const START = "\n;(async () => {"

async function run(command, ...words) {
  const child = Bun.spawn([command, ...words], {
    stdout: "pipe", stderr: "pipe",
  })
  const [out, complaint] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text()])
  if (await child.exited !== 0) throw Error(command + " " + words.join(" ") + "\n" + complaint)
  return out
}

const soundloom = (...words) => run(program, ...words)

async function made(name, ...words) {
  await soundloom(...words, "--replace")
  return readFile(at(name))
}

async function use(page, check, size = "1360,960") {
  const body = await readFile(join(import.meta.dir, check + ".js"), "utf8")
  const html = await readFile(page, "utf8")
  const end = html.lastIndexOf("</script>")
  const script = `${START}
  const expect = (condition, message) => { if (!condition) throw Error(message) }
  const same = (a, b) => a.length === b.length && a.every((value, i) => value === b[i])
  const packed = value => typeof value === "string" ? value : Array.from(new Uint8Array(value.buffer, value.byteOffset, value.byteLength), byte => byte.toString(16).padStart(2, "0")).join("")
  const check = async () => { ${body} }
  let verdict
  try {
    const found = await check()
    verdict = {found: Object.fromEntries(Object.entries(found ?? {}).map(([name, value]) => [name, packed(value)]))}
  } catch (error) { verdict = {failure: error.stack} }
  await fetch("/", {method: "POST", body: JSON.stringify(verdict)})
})()
`
  const {promise, resolve, reject} = Promise.withResolvers()
  const server = Bun.serve({
    port: 0, hostname: "127.0.0.1", maxRequestBodySize: 2 ** 30,
    async fetch(request) {
      if (request.method === "POST") resolve(await request.json())
      return new Response(html.slice(0, end) + script + html.slice(end), {headers: {"Content-Type": "text/html"}})
    },
  })
  const profile = await mkdtemp(at("profile-"))
  const browser = Bun.spawn([chromium,
    "--headless=new", "--no-first-run", "--disable-background-networking", "--disable-gpu", "--disable-extensions", "--mute-audio",
    "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--autoplay-policy=no-user-gesture-required",
    "--window-size=" + size, "--user-data-dir=" + profile, server.url.href,
  ], {stdout: "ignore", stderr: "ignore", env: {...process.env, XDG_CONFIG_HOME: folder, CHROMIUM_USER_FLAGS: ""}})
  const timer = setTimeout(() => reject(Error(check + " did not finish")), 40000)
  try {
    const {found, failure} = await promise
    if (failure) throw Error(check + " at " + size + ": " + failure)
    console.log("ok", check, size)
    return found
  } finally {
    clearTimeout(timer)
    browser.kill()
    await browser.exited
    server.stop(true)
    await rm(profile, {recursive: true, force: true})
  }
}

function equal(found, expected, what) {
  if (found !== Buffer.from(expected).toString("hex")) throw Error(what + " differs between the page and the program")
}

async function checkStudio() {
  await soundloom("page", example("low-tide.slt"), at("studio.html"))
  const wide = await use(at("studio.html"), "studio")
  const narrow = await use(at("studio.html"), "studio", "412,915")
  if (JSON.stringify(wide) !== JSON.stringify(narrow)) throw Error("the studio depends on the size of the window")
  await writeFile(at("take.slp"), Buffer.from(wide.project, "hex"))
  await writeFile(at("take.slb"), Buffer.from(wide.sampled, "hex"))
  equal(wide.wav, await made("take.wav", "render", at("take.slp"), at("take.wav")), "studio recording")
  equal(wide.midi, await made("take.mid", "convert", at("take.slp"), at("take.mid")), "studio MIDI")
  equal(wide.sampledWav, await made("take.wav", "render", at("take.slb"), at("take.wav")), "studio recording with a sample")
}

async function checkArranger() {
  await writeFile(at("chime.loom"), await readFile(example("chime.loom")))
  await writeFile(at("overlap.mix"), await readFile(example("overlap.mix")))
  await soundloom("page", at("overlap.mix"), at("arranger.html"))
  const found = await use(at("arranger.html"), "arranger")
  await use(at("arranger.html"), "arranger", "412,915")
  await writeFile(at("edited.mix"), Buffer.from(found.text, "hex"))
  equal(found.before, await made("mix.wav", "render", at("overlap.mix"), at("mix.wav")), "mix")
  equal(found.after, await made("mix.wav", "render", at("edited.mix"), at("mix.wav")), "edited mix")
  equal(found.stem, await made("mix.wav", "render", at("edited.mix"), at("mix.wav"), "--track", "west", "--from", "101", "--to", "8703"), "stem")
}

async function checkRehearsal() {
  await soundloom("page", example("staff/glass-house.staff"), at("rehearsal.html"))
  const {source, player} = await use(at("rehearsal.html"), "rehearsal")
  await writeFile(at("exported.html"), player.slice(0, player.indexOf(START)) + "</script></body></html>")
  await writeFile(at("exported.staff"), source)
  const {full} = await use(at("exported.html"), "player")
  equal(full, await made("exported.wav", "render", at("exported.staff"), at("exported.wav")), "player made by the page")
}

async function checkPlayer() {
  await writeFile(at("practice.staff"), "tempo 135\nrate 24000\nat 48 110\nkey D minor\nmeter 2/4\npatch flute organ 42 100 50 88\npart Air 2 G3 A5 flute 25@62\n| F4+A4:36!75 E4:12\n| D4:48\npart Bass mono C2 C4 pluck 20@35\n| D2:48\n| A2:48\n")
  await writeFile(at("tied.staff"), "tempo 117\nrate 24000\nat 96 89\nkey C major\nmeter 4/4\npart Air 2 G3 A5 triangle 28@35\n| E4+G4:72!65 ~:24\n| ~:72 F4:24\npart Bass mono C2 C4 pluck 20@60\n| C3:96\n| ~:96\n")
  for (const [name, from, to] of [["practice", "48", "96"], ["tied", "96", "192"]]) {
    const staff = at(name + ".staff")
    await soundloom("page", staff, at(name + ".html"), "--player")
    for (const size of ["1360,960", "412,915"]) {
      const found = await use(at(name + ".html"), "player", size)
      equal(found.full, await made("a.wav", "render", staff, at("a.wav")), "whole score")
      equal(found.solo, await made("a.wav", "render", staff, at("a.wav"), "--track", "Air"), "solo part")
      equal(found.segment, await made("a.wav", "render", staff, at("a.wav"), "--from", from, "--to", to), "second bar")
    }
  }
}

try {
  await checkStudio()
  await checkArranger()
  await checkRehearsal()
  await checkPlayer()
} finally {
  await rm(folder, {recursive: true, force: true})
}
