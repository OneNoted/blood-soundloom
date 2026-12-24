# Studio

Studio is a step sequencer with eight lanes and sixteen steps. [Open it in the browser](https://onenoted.github.io/blood-soundloom/studio/), or make a page of your own that works offline:

```sh
soundloom page examples/low-tide.slt studio.html
soundloom page examples/jetty.loom jetty.html
```

The page takes a project, a text score that fits the grid or a MIDI file, and has it loaded when it opens.

## Paint and play

Click a step to turn it on or off, Shift-click to look at one without changing it. The panels below change the lane, its envelope, the selected step and the mix, and you hear the change in the running loop. **Fill lane** spreads notes of a scale over the bar.

There are eight patterns, A to H. The playlist says in which order they play. **Copy** and **Paste** make a variation.

**Piano roll** shows one lane with its pitches. Click an empty square to add a note, drag to hold it, click a note to remove it and Shift-drag to move it. A lane plays one note at a time, so a chord needs several lanes.

Play the selected lane with the keys **A W S E D F T G Y H U J K**. The first is the key of the lane. Drums use **A S D F G H**. **Record** loops the pattern and writes what you play on the nearest steps.

Save the project before you close the page. **Export WAV** writes the pattern or the playlist at 24 kHz.

## The project as text

**Tracker** shows the whole project as text, which you can edit there or in any editor.

```sh
soundloom convert examples/low-tide.slt low-tide.slp
soundloom convert low-tide.slp edit.slt
soundloom render edit.slt low-tide.wav
```

`.slt` is text, `.slp` the same in 4 KB of binary, and nothing is lost between them. [Low Tide](../examples/low-tide.slt) shows all parts of the format:

1. `SL1`, then tempo, master level, swing, echo amount, echo steps, darken and drive
2. `>ABCD`, the playlist
3. Eight lines with number, voice, volume, pan, key, mute, attack, decay, sustain and release of a lane. The voices 1 to 10 are triangle, square, pulse, saw, pluck, drums, sine, organ, bell and pad
4. Lines such as `A4` for lane 4 of pattern A, followed by sixteen steps

A dot is an empty step. `F#4!80:75*2` plays F sharp twice, at velocity 80, each hit for 75 percent of its time. `G4~4` holds a note for four steps, up to 252, across bars if need be. Lanes that are missing are empty. A file has at most 64 KiB.

## Scores and grids

```sh
soundloom convert examples/jetty.loom jetty.slp
soundloom convert jetty.slp recovered.loom
```

A score fits the grid if it has one tempo, no automation, notes on sixteenths and at most eight lanes, where every tone of a chord takes one. [Jetty](../examples/jetty.loom) does and sounds the same both ways. Back to a score works as long as swing, echo, darken and drive are zero and the master is at 100. Muted lanes and patterns that are not in the playlist stay behind.

## Recordings as instruments

A lane can play a recording of up to five seconds instead of a voice.

```sh
soundloom render examples/intervals.loom row.wav
soundloom edit row.wav a.wav --from 1s --to 1375ms --root A4 --loop 50ms:300ms
soundloom bind jetty.slp lead.slb 5 a.wav
soundloom info lead.slb
soundloom render lead.slb song.wav
soundloom page lead.slb lead.html
```

`.slb` is a project with its recordings, converted to 24 kHz mono. The root note in the file, or `--root C4`, says which note plays it as it is. The first loop goes round until the note ends. Large jumps up can alias.

```sh
soundloom extract lead.slb converted.wav 5
soundloom extract lead.slb cut.wav 5 --baked
soundloom convert lead.slb grid.slt
soundloom regrid lead.slb grid.slt revised.slb
soundloom unbind lead.slb synth.slp 5
```

`extract` gets the recording back, with `--baked` as the lane plays it: trimmed, turned round and with its loop. `regrid` gives the recordings to an edited project. `unbind` returns to the voice. MIDI files never contain recordings.

On the page, **Load sample** opens a WAV file up to 8 MiB. Drag in the upper half of the waveform to trim it and in the lower half to set the loop. **Snap to zero** moves an edge to the next place where the wave crosses zero, so that it does not click. **Apply sample** keeps the change, **Use synth** removes the recording.
