# Scores

A `.loom` file is a list of tracks. Each one is a line that starts at beat zero.

```text
tempo 144
triangle 32 C4+G4:24 Eb4+Bb4:18 F4+C5:6
square 12 -:6 G5:6 Eb5:12 -:6 Bb4:6 D5:12
```

Save this as `call.loom` and play it, or start with one of the scores in [`examples/`](../examples/).

```sh
soundloom info examples/lantern.loom
soundloom render examples/lantern.loom lantern.wav
soundloom convert examples/lantern.loom lantern.mid
soundloom events examples/estuary.loom
```

`events` lists every note with its ticks and frames, after all phrases have been expanded. Ends are exclusive.

## Notes

- `tempo 144` counts quarter notes per minute, from 30 to 300.
- A track begins with a voice and a volume from 0 to 100. The voices are `triangle`, `square`, `pulse`, `saw`, `sine`, `organ`, `bell`, `pad`, `pluck` and `drums`. Every tone of a chord gets the full volume, so start low.
- Notes go from `C0` to `B7`, with `#` and `b`. `A4` is 440 Hz.
- `+` joins up to eight pitches into a chord. `-` is a rest. `|` helps the eye and takes no time.
- A quarter note has 24 ticks, which is also the length of a note without a number. `:12` is an eighth note, `:8` a triplet, `:18` a dotted eighth. One event lasts 1 to 960 ticks.
- `!40` plays a note at 40 percent of the track.
- `~:24` holds the notes before it for another 24 ticks.
- `x3` plays the phrase before it three times in all, counted from the last such mark or the start of the track.
- Spaces separate everything. Empty lines and lines that start with `;` are ignored.

The longest track sets the length. The sound is 16-bit PCM, mono unless something is panned, at 16,000 Hz unless a line such as `rate 44100` says otherwise. A score may have 64 tracks, 65,536 notes and a million ticks, and last 30 minutes.

## Phrases

Give a phrase a name and place it with `@`.

```text
tempo 120
pattern call E4:6 -:6 G4:12
pattern turn @call A4:12 G4:12
pluck 40 @turn x2
triangle 24 E2:48 A2:48
```

`@call^7` plays it seven semitones higher, `@call^-12` an octave lower. A pattern can use the ones above it.

`let` calculates a phrase from others, and `def` names a calculation.

```text
tempo 120
pattern cell D4:8 F4:8 A4:8
def answer(x, interval) = chain(x, level(shift(x, interval), 70))
let tune = answer(cell, 7)
triangle 25 @tune x4
pluck 20 -:24 @tune^-12 x3
```

| Expression | Result |
| --- | --- |
| `chain(a, b)` | One phrase after another |
| `repeat(p, 4)` | The phrase 1 to 128 times |
| `rest(24)` | Silence |
| `shift(p, 7)` | Transposed by semitones |
| `reverse(p)` | Mirrored in time |
| `crop(p, 24, 96)` | Ticks 24 to 95, with crossing notes cut |
| `stretch(p, 3, 2)` | Every position times 3/2, rounded down |
| `gate(p, 75)` | Notes shortened to 75 percent, the phrase as long as before |
| `level(p, 70)` | Velocities at 70 percent |

An expression can have 256 operations and nest 24 levels deep. [Estuary](../examples/estuary.loom) builds four parts from two short patterns this way.

## Voices of your own

```text
tempo 90
patch silk organ 65 200 60 140
silk:17 24@45 D3+F3+A3:48 C3+E3+G3:48
```

`patch` names a voice with its own envelope: attack, decay and release in milliseconds and the level it settles at in percent. When a note is shorter than its stages, they shrink together. The number after the colon is a MIDI program from 1 to 128 and only matters for MIDI.

Organ adds four harmonics, bell a fifth one that fades fast, and pad three oscillators slightly out of tune. High notes can alias, less so at a higher `rate`.

`drums` has six keys: `C2` kick, `D2` snare, `D#2` clap, `F#2` closed hat, `A2` low tom and `A#2` open hat. `C2+F#2:12` hits two at once.

## Tempo, pan and automation

`at 96 88` changes the tempo to 88 at tick 96, for all tracks and for notes that are held across it.

`pluck 32@0` puts a track on the left, `32@100` on the right. The first pan makes the recording stereo.

```text
tempo 90
pad 48 D3+F3+A3:96
volume 1 0=0 24=100 72=80 96=0
pan 1 0=10 96=90
```

`volume` and `pan` draw a curve for a track, counted from 1, through up to 512 points of tick and percent. The first point has to be at tick 0, and the last one holds.

[Afterglow](../examples/afterglow.loom) and [Icehouse](../examples/icehouse.loom) use all of this.

## Stems, excerpts and levels

```sh
soundloom render examples/chime.loom harmony.wav --track 1
soundloom render examples/chime.loom middle.wav --from 6 --to 36
soundloom levels examples/icehouse.loom
soundloom render examples/chime.loom balanced.wav --peak 90
```

A stem is as long as the whole piece, so that stems line up. An excerpt goes from one tick to another, and notes that cross its start keep their phase and envelope. `levels` tells the peak before clipping, RMS and the number of clipped samples for each channel. `--peak 90` raises or lowers the recording until its peak is at 90 percent.
