export const open = body => body
  .replace(/M110 (-\d+) H\d+/g, "M-4000 $1 H9000")
  .replace(/<path class='terminal' d='M(\d+) 0v-40'\/>/g, (bar, x) => `${bar}<circle cx='${x - 13}' cy='-15' r='2.6'/><circle cx='${x - 13}' cy='-25' r='2.6'/>`)

const all = (node, selector) => Array.from(node.querySelectorAll(selector))
const number = (node, name) => Number(node.dataset[name])

export const step = name => Number(name.at(-1)) * 7 + "CDEFGAB".indexOf(name[0])

export class Drawing {
  constructor(paper) {
    this.paper = paper
    this.systems = all(paper, ".system")
    this.frames = this.systems.flatMap(system => all(system, ".boundary")).at(-1).dataset.frame | 0
    this.width = Math.max(...this.systems.map(system => system.viewBox.baseVal.width))
    this.bars = this.systems.flatMap((system, row) => all(system, ".measure").map(node => {
      const beats = all(node, ".beat, .boundary").map(beat => ({frame: number(beat, "frame"), x: number(beat, "x")}))
      return {row, left: Number(node.querySelector(".number").getAttribute("x")), right: beats.at(-1).x, beats}
    }))
    this.events = all(paper, ".event").map(node => {
      const note = node.querySelector(".note")
      const [line, column] = note ? [number(note, "line"), number(note, "column")] : [number(node, "restLine"), number(node, "restColumn")]
      return {node, start: number(node, "start"), end: number(node, "end"), line, column, held: node.dataset.held === "1"}
    })
    this.notes = all(paper, ".note")
  }

  static from(paper, body) {
    const inert = document.createElement("template")
    inert.innerHTML = open(body)
    paper.replaceChildren(...all(inert.content, ".system"))
    for (const system of all(paper, ".system")) system.removeAttribute("xmlns")
    return new Drawing(paper)
  }

  at(frame) {
    const bar = this.bars.find(({beats}) => frame < beats.at(-1).frame) ?? this.bars.at(-1)
    const i = Math.min(Math.max(0, bar.beats.findLastIndex(beat => beat.frame <= frame)), bar.beats.length - 2)
    const [from, to] = [bar.beats[i], bar.beats[i + 1]]
    return {row: bar.row, x: from.x + (to.x - from.x) * (frame - from.frame) / (to.frame - from.frame)}
  }

  find({line, column, name}) {
    const here = this.notes.filter(note => number(note, "line") === line && number(note, "column") === column && note.closest(".event").dataset.held === "0")
    return here.find(note => note.dataset.name === name) ?? here.find(note => name && step(note.dataset.name) === step(name)) ?? here[0]
  }

  attack(note) {
    return this.notes.find(({dataset}) => dataset.part === note.dataset.part && dataset.note === note.dataset.note) ?? note
  }
}
