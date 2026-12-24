# Changelog

## 0.29.0

Soundloom now builds with [Blood](https://blood-lang.org) itself, and it has a website.

### New

- [Soundloom in the browser](https://onenoted.github.io/blood-soundloom/): a score that plays on while you drag its notes or edit its text, with Studio, the arranger and the score editor beside it.
- The score editor runs completely in its page. It used to need a local Python server.
- A link can carry a whole score, and the editor opens it.
- Every command has `--help`, and files are recognised by their ending.
- `.choir` templates and `.musicxml` files work wherever a staff does.
- `--replace` overwrites a file. A write that is interrupted leaves the old file alone.
- Programs for Linux and macOS with every release.

### Changed

- 50 commands became 29. The old names are gone:

  | Before | Now |
  | --- | --- |
  | `mix`, `bounce`, `concert` | `render` |
  | `stem`, `slice`, `normalize` | `render` with `--track`, `--from` and `--to`, `--peak` |
  | `midi`, `perform`, `import`, `musicxml`, `fromxml`, `sheet`, `voice`, `grid`, `transcribe`, `pack`, `unpack`, `strip`, `freeze`, `flatten` | `convert` |
  | `inspect`, `timeline`, `setlist`, `bank` | `info` |
  | `practice`, `review` | `page` |
  | `meter`, `analyze` | `levels` |
  | `takes` | `split` |
  | `bake` | `extract --baked` |
  | `process`, `batch`, `album` | `master` |

- `check` prints what it finds as `file:line:column` and ends with status 4. Refused input is 2 and a file error is 3.
- Tables go to standard output instead of a file.
- Messages and `keys` spell a note as the score does: `Eb` stays `Eb` and is no longer called `D#`.
- A result needs the ending of its kind, such as `.staff` after `rekey` or `.slb` after `bind`.
- A bar without a note is a finding of `check` with a repair, not a line that cannot be read.
- Undo goes back 64 steps in Studio and the arranger.
- Sheet music has a key signature, and a sharp or flat stands only where a note differs from it. The last bar line has its thick stroke at the end.
- A page with the engine in it is about 600 KB, up from 200 to 260 KB.

The sound is the same, sample by sample.

### Gone

- PDF files in the rehearsal kit, because they needed Chromium. The kit has a printable page for each player instead.
- `adjust`. The score editor and the [library](docs/browser.md) do the same.
- The Python and Node tools.

## Earlier versions

- 0.28.0: hear a repair before it is written, and the Lantern Waltz workshop
- 0.27.0: keys and registers that every part can play
- 0.26.0: ties in sound, sheet music and MusicXML
- 0.25.0: MusicXML import and lead sheets
- 0.24.0: MusicXML export
- 0.23.0: the rehearsal editor
- 0.22.0: practice pages that work offline
- 0.21.0: printable scores and parts
- 0.20.0: four-part voicing
- 0.19.0: chord progressions that are checked
- 0.18.0: counterpoint and cadence rules
- 0.17.0: staves with ranges, bars and keys
- 0.16.0: the arranger
- 0.15.0: multitrack timelines
- 0.14.0: mastering recipes
- 0.13.0: waveform editing in Studio
- 0.12.0: recordings as instruments
- 0.11.0: sample rate conversion, and recordings in set lists
- 0.10.0: tuning, spectra and splitting into takes
- 0.9.0: cutting WAV files
- 0.8.0: set lists
- 0.7.0: piano roll, live recording, and scores in Studio
- 0.6.0: MIDI import and Studio projects as text
- 0.5.0: envelopes, automation and level meters
- 0.4.0: phrase functions
- 0.3.0: Studio
- 0.2.0: patterns, stereo and drums
- 0.1.0: scores as text, WAV and MIDI
