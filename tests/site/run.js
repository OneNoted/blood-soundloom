import {mkdtemp, readFile, rm, writeFile} from "node:fs/promises"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {visit} from "../browser.js"

const root = join(import.meta.dir, "../..")
const site = join(root, "build/site")
const folder = await mkdtemp(join(tmpdir(), "site-"))

async function rendered(text) {
  const [score, sound] = [join(folder, "tune.staff"), join(folder, "tune.wav")]
  await writeFile(score, text)
  const child = Bun.spawnSync([join(root, "build/soundloom"), "render", score, sound, "--replace"])
  if (child.exitCode) throw Error(child.stderr.toString())
  return Buffer.from(await readFile(sound)).toString("hex")
}

try {
  const index = await readFile(join(site, "index.html"), "utf8")
  const html = index.replace("</body>", '<script type="module"></script></body>')
  for (const size of ["1280,800", "390,844"]) {
    const {text, sound} = await visit({html, check: join(import.meta.dir, "loom.js"), size, folder, site})
    if (sound !== await rendered(text)) throw Error("the page and the program play different samples")
  }
  await visit({html, check: join(import.meta.dir, "hostile.js"), size: "1280,800", folder, site})
} finally {
  await rm(folder, {recursive: true, force: true})
}
