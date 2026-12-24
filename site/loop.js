const FADE = 0.03

export class Loop {
  context = null
  playing = null

  open() {
    this.context ??= new AudioContext()
    if (this.context.state !== "running") this.context.resume()
    return this.context
  }

  buffer({samples, channels, rate}) {
    const buffer = this.open().createBuffer(channels, samples.length / channels, rate)
    for (let c = 0; c < channels; c++) {
      const out = buffer.getChannelData(c)
      for (let i = 0; i < out.length; i++) out[i] = samples[i * channels + c] / 32768
    }
    return buffer
  }

  play(sound, place = 0) {
    const context = this.open()
    const [source, gain] = [context.createBufferSource(), context.createGain()]
    source.buffer = this.buffer(sound)
    source.loop = true
    source.connect(gain).connect(context.destination)
    const {duration} = source.buffer
    const now = context.currentTime
    this.fade(now)
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(1, now + (place ? FADE : 0.004))
    source.start(now, place * duration)
    this.playing = {source, gain, duration, start: now - place * duration}
  }

  change(sound) {
    if (this.playing) this.play(sound, this.place())
  }

  once(sound) {
    const source = this.open().createBufferSource()
    source.buffer = this.buffer(sound)
    source.connect(this.context.destination)
    source.start()
  }

  fade(now) {
    if (!this.playing) return
    const {source, gain} = this.playing
    gain.gain.cancelScheduledValues(now)
    gain.gain.setValueAtTime(1, now)
    gain.gain.linearRampToValueAtTime(0, now + FADE)
    source.stop(now + FADE)
  }

  stop() {
    if (this.playing) this.fade(this.context.currentTime)
    this.playing = null
  }

  place() {
    const {start, duration} = this.playing
    return Math.max(0, this.context.currentTime - start) % duration / duration
  }

  seen() {
    const {duration} = this.playing
    return (this.place() + 1 - (this.context.outputLatency || 0) % duration / duration) % 1
  }
}
