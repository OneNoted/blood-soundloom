# Soundloom

Write a score in a text file and render it to audio with a Blood synthesizer.

## Build

Run `sh tools/bootstrap.sh` to build the pinned [Transfusion](https://github.com/AfkaraLP/transfusion) interpreter. You need Git, Cargo and Rust with the 2024 edition on Linux.

```sh
.tools/blood check
.tools/blood test
.tools/blood run -- --help
```

## First render

```sh
.tools/blood run -- inspect examples/lantern.loom
.tools/blood run -- render examples/lantern.loom lantern.wav
.tools/blood run -- midi examples/lantern.loom lantern.mid
.tools/blood run -- pitch Db4
```

Choose a new output path each time. The interpreter checks for an existing file before writing. Run `python3 tools/verify.py` from the repository root for an independent check of PCM tuning, silence, levels, example renders and MIDI bytes.

## Score

```text
tempo 144
triangle 32 C4+G4:24 Eb4+Bb4:18 F4+C5:6
square 12 -:6 G5:6 Eb5:12 -:6 Bb4:6 D5:12
```

Each line after the tempo starts a parallel track at beat zero. Use spaces as separators. Empty lines and lines beginning with a semicolon are ignored.

- Set tempo in quarter notes per minute from 30 to 300.
- Start a track with `triangle`, `pluck`, `square`, `pulse` or `saw`, then volume from 0 to 100. Start low. Each chord tone gets the full track volume.
- Write notes from C0 through B7 with uppercase letters. Sharps and flats use `#` and `b`. A4 is 440 Hz.
- Join up to eight simultaneous pitches with `+`. A dash is a rest. A standalone `|` helps group phrases and takes no time.
- Each event lasts 24 ticks by default, one beat. Append `:1` through `:960` to change it. Eighth notes take 12 ticks, triplet eighths 8 and dotted eighths 18.

The longest track sets the duration, including trailing rests. The mixer sums voices with short attack and release ramps and clips at signed 16-bit limits. Output is mono PCM at 16 kHz, capped at 1,920,000 frames (two minutes). The oscillators can alias at high pitches.

MIDI export writes format 1 with a tempo track and up to 15 melodic channels. Track volume controls note velocity. Assign instruments in your sequencer.

A marker such as `x3` plays the preceding phrase three times total. It starts at the beginning of the track or just after the previous repeat marker. Counts run from 2 through 32.
