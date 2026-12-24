import {mkdtemp, readFile, rm} from "node:fs/promises"
import {basename, join} from "node:path"

const chromium = process.env.CHROMIUM ?? "chromium"

export const START = "\n;(async () => {"

const wrapped = body => `${START}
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

export async function visit({html, check, size, folder, site}) {
  const name = basename(check, ".js")
  const end = html.lastIndexOf("</script>")
  const page = html.slice(0, end) + wrapped(await readFile(check, "utf8")) + html.slice(end)
  const {promise, resolve, reject} = Promise.withResolvers()
  const server = Bun.serve({
    port: 0, hostname: "127.0.0.1", maxRequestBodySize: 2 ** 30,
    async fetch(request) {
      if (request.method === "POST") resolve(await request.json())
      const {pathname} = new URL(request.url)
      if (site && pathname !== "/") {
        const file = Bun.file(join(site, pathname))
        return await file.exists() ? new Response(file) : new Response("", {status: 404})
      }
      return new Response(page, {headers: {"Content-Type": "text/html"}})
    },
  })
  const profile = await mkdtemp(join(folder, "profile-"))
  const browser = Bun.spawn([chromium,
    "--headless=new", "--no-first-run", "--disable-background-networking", "--disable-gpu", "--disable-extensions", "--mute-audio",
    "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--autoplay-policy=no-user-gesture-required",
    "--window-size=" + size, "--user-data-dir=" + profile, server.url.href,
  ], {stdout: "ignore", stderr: "ignore", env: {...process.env, XDG_CONFIG_HOME: folder, CHROMIUM_USER_FLAGS: ""}})
  const timer = setTimeout(() => reject(Error(name + " did not finish")), 40000)
  try {
    const {found, failure} = await promise
    if (failure) throw Error(name + " at " + size + ": " + failure)
    console.log("ok", name, size)
    return found
  } finally {
    clearTimeout(timer)
    browser.kill()
    await browser.exited
    server.stop(true)
    await rm(profile, {recursive: true, force: true})
  }
}
