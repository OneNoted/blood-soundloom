const $ = id => document.getElementById(id)
const number = id => Number($(id).value)
const all = (node, selector) => Array.from(node.querySelectorAll(selector))

function make(parent, tag, className = "", text = "") {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = text
  parent.append(node)
  return node
}

function download(bytes, name, type = "application/octet-stream") {
  const link = document.createElement("a")
  link.href = URL.createObjectURL(new Blob([bytes], {type}))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

const decibels = peak => peak ? (20 * Math.log10(peak / 32768)).toFixed(2) : "−∞"

function sound(context, samples, channels, rate) {
  const buffer = context.createBuffer(channels, samples.length / channels, rate)
  for (let c = 0; c < channels; c++) {
    const out = buffer.getChannelData(c)
    for (let i = 0; i < out.length; i++) out[i] = samples[i * channels + c] / 32768
  }
  const source = context.createBufferSource()
  source.buffer = buffer
  source.connect(context.destination)
  return source
}
