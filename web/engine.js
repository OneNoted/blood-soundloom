export class Refused extends Error {
  constructor({message, line}) {
    super(message)
    this.line = line
  }
}

export const unpacked = text => Uint8Array.from(atob(text), c => c.charCodeAt(0))

export class Engine {
  static async start(page, text) {
    const plain = new Blob([unpacked(text)]).stream().pipeThrough(new DecompressionStream("gzip"))
    return Engine.load(page, new Response(plain))
  }

  static async load(page, response) {
    const {instance} = await WebAssembly.instantiate(await (await response).arrayBuffer(), {})
    return new Engine(page, instance.exports)
  }

  constructor(page, exports) {
    exports.__wasm_call_ctors?.()
    this.page = page
    this.exports = exports
    this.session = exports.soundloom_open()
  }

  lend(bytes, use) {
    const {blood_alloc, blood_free, memory} = this.exports
    const size = Math.max(1, bytes.length)
    const at = blood_alloc(size, 16) >>> 0
    if (!at) throw new RangeError("Soundloom is out of memory")
    new Uint8Array(memory.buffer, at, bytes.length).set(bytes)
    try {
      return use(at)
    } finally {
      blood_free(at, size)
    }
  }

  read(part) {
    const {memory, soundloom_read} = this.exports
    const size = soundloom_read(this.session, part, 0, 0) >>> 0
    return this.lend(new Uint8Array(size), at => {
      soundloom_read(this.session, part, at, size)
      return new Uint8Array(memory.buffer, at, size).slice()
    })
  }

  ask(ask, fields = {}, file = new Uint8Array()) {
    const text = new TextEncoder().encode(JSON.stringify({[this.page]: {ask, ...fields}}))
    const fine = this.lend(text, at => this.lend(file, from =>
      this.exports.soundloom_ask(this.session, at, text.length, from, file.length)))
    const facts = JSON.parse(new TextDecoder().decode(this.read(0)))
    if (!fine) throw new Refused(facts)
    return facts
  }

  file() { return this.read(1) }
}
