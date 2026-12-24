# Soundloom

Soundloom turns music written as plain text into sheet music and sound. It checks the parts for mistakes, plays them with its own synthesizer, and writes WAV, MIDI and MusicXML.

[Try it in your browser](https://onenoted.github.io/blood-soundloom/) · [Guides](docs/README.md) · [Releases](https://github.com/OneNoted/blood-soundloom/releases) · [![CI](https://github.com/OneNoted/blood-soundloom/actions/workflows/ci.yml/badge.svg)](https://github.com/OneNoted/blood-soundloom/actions/workflows/ci.yml)

[![Two staves of sheet music while they play, each above a coloured band with the line of text that writes it](docs/soundloom.webp)](https://onenoted.github.io/blood-soundloom/)

## What you can do with it

- **Hear a change while you type it.** On the [front page](https://onenoted.github.io/blood-soundloom/) you drag a note or edit its text, and the music goes on playing with the new note.
- **Find wrong notes before the rehearsal.** `soundloom check duet.staff` compares every bar with the key, the range of each part, the chords and [the rules you choose](docs/counterpoint.md), such as no parallel fifths. The [score editor](docs/editor.md) lets you hear a repair before you take it.
- **Hand out parts.** `soundloom kit waltz.staff waltz.zip` packs sheet music for everybody, a recording, MIDI, MusicXML and a page to [practise with](docs/notation.md#practise-with-the-page), slower or without your own part.
- **Exchange scores.** `soundloom convert` reads and writes [MIDI and MusicXML](docs/exchange.md).
- **Build a beat or a whole song.** [Studio](https://onenoted.github.io/blood-soundloom/studio/) is a step sequencer with ten voices and a sampler, the [Arranger](https://onenoted.github.io/blood-soundloom/arranger/) a timeline for scores, beats and recordings.
- **Work on recordings.** Cut, tune, split and [master](docs/processing.md) WAV files [from the command line](docs/recordings.md).

## Install

**In the browser:** nothing to install, [open the page](https://onenoted.github.io/blood-soundloom/). What you write stays on your machine.

**As a program:** take the archive for your system from the [latest release](https://github.com/OneNoted/blood-soundloom/releases/latest): `soundloom-linux-x86_64.tar.gz`, `soundloom-linux-arm64.tar.gz` or `soundloom-macos-arm64.tar.gz`. The program inside is `soundloom/soundloom`.

**From source:** install [Blood](https://blood-lang.org) and Clang, then build.

```sh
curl -fsSLO https://github.com/anomalyco/blood/raw/HEAD/tools/install/install.sh && sh install.sh
export PATH="$HOME/.blood/bin:$PATH"

git clone https://github.com/OneNoted/blood-soundloom
cd blood-soundloom
blood pkg update
mkdir -p build
blood build -o build/soundloom
export PATH="$PWD/build:$PATH"
```

## A first session

Save this as `duet.staff`. A note is a letter and an octave, `:12` makes it an eighth, and each line with a `|` is one bar.

```text
tempo 104
key C major
meter 4/4
rule parallels Reed Bow
part Reed mono C4 E5 organ 40
| E4:12 F4:12 G4 A4 G4
| F4:36 E4:12 D4 F#4
part Bow mono C2 C4 triangle 40
| C3:48 F3 E3
| D3 C3 G2:48
```

One note does not belong to the key. The exit status of `check` is 4 when it finds something.

```sh
$ soundloom check duet.staff
duet.staff:7:18 Reed bar 2 tick 72: F#4 outside C major in F#4, try F4 or write ?F#4
1 staff violation
```

Change `F#4` to `B4`, and hear it.

```sh
$ sed -i.bak 's/F#4/B4/' duet.staff
$ soundloom check duet.staff
checked C major, parts 2, bars per part 2, notes 15, ticks 192
$ soundloom render duet.staff duet.wav
Saved duet.wav
$ soundloom convert duet.staff duet.html
Saved duet.html
```

`duet.html` is the sheet music, ready to print. There are finished pieces in [examples](examples/): a waltz for four parts, a dance in 6/8, a song of six tracks.

## How it works

The text becomes typed values: notes that remember how they were spelled, parts with a range, bars with a length. The checker, the engraver, the synthesizer and the exporters all read these same values. The synthesizer calculates with integers only, so a score gives the same samples on every machine, in the program and in the browser.

| Folder | Contents |
| --- | --- |
| [`engine/`](engine/) | The library. `score` reads text and phrases, `staff` checks parts, `engrave` draws, `synth` and `mix` make sound, `studio`, `wav`, `midi`, `musicxml` and `master` do what they say |
| [`cli/`](cli/) | The command line, derived from one enum of 29 commands |
| [`wasm/`](wasm/) | The same engine as a [WebAssembly library](docs/browser.md) with sessions |
| [`web/`](web/) | Studio, the arranger and the score editor, which `soundloom page` writes as single files |
| [`site/`](site/) | The website |

For readers of [Blood](https://blood-lang.org): no function in `engine/` has a `needs` row, so none of them can touch files or the clock, and the compiler checks that. Keys, spellings, voices, chords and edits are enums and small structs, and errors know their line and column. Tests try every key against every placement, search voicings exhaustively and hold the sound of all examples to a checksum. `mise run check`, `lint`, `test` and `site` run what CI runs.

## Limits

- Ten simple voices, no plugins and no microphone. The samples in Studio last up to five seconds.
- A staff has one key and one meter for the whole piece. Sheet music has no slurs, lyrics or repeat signs, and triplets are drawn as notes with a tick count. For those, export MusicXML and finish it in a notation program.
- MusicXML is read with one staff for each part, one key and no repeats. A piano score has to be split in two first.
- Recordings are WAV with whole numbers, not MP3, FLAC or floating point.
- The pages were tested in Chromium and Firefox, not in Safari.
- Blood is pre-alpha and changes often.

## More

[Groove](https://github.com/OneNoted/blood-groove) cuts and joins FLAC recordings, for music that exists already. [Galley](https://github.com/OneNoted/blood-galley) typesets a text file as a PDF, for the programme notes. Both belong to a [collection of programs in Blood](https://github.com/OneNoted/blood-transfusions-boogaloo).
