# Soundloom

Write a score in a text file and render it to audio with a Blood synthesizer.

## Build

Use [mise](https://mise.jdx.dev/) and Git on Linux. The first install builds the pinned [Transfusion](https://github.com/AfkaraLP/transfusion) interpreter with Rust.

```sh
mise trust
mise install
mise run test
mise run run -- --help
```

## Hear a repair

Run `mise run rehearse` and choose **Workshop · Lantern Waltz**. Listen to the draft, compare alternatives and work through five musical problems in three edits. The [workshop guide](docs/workshop.md) includes the command-line route and the checked score.

Run `mise run lantern` to create `build/lantern-waltz.zip` with an offline player, the recording, printable parts, MIDI, MusicXML, both scores and the workshop. The kit builder uses Chromium to print the PDFs. Run `mise run test-workshop` to check every suggested pitch against the source.

## Rehearsal editor

Run `mise run rehearse`, then open the local address it prints. Click a printed note to hear or edit it. Try **Exercise · Pitch and meter** to repair a draft, or choose **Cloister template** and press **Voice** to arrange a choir. The [editor guide](docs/rehearsal.md) covers local processing, saving work and exporting a portable player.
Try [Blue Hour](examples/staff/blue-hour.staff) and choose MusicXML to open the full score or a single line in a notation editor. See [engraving](docs/notation.md#engraving).
Open [Rain Glass](examples/staff/rain-glass.musicxml) to bring a part back into rehearsal. The [MusicXML import guide](docs/releases/v0.25.0.md) covers conversion limits.
Try [Late Light](examples/staff/late-light.staff) for a 5/4 ensemble study in [ties and reattacks](docs/releases/v0.26.0.md).
Open [High Wire](examples/staff/high-wire.staff) and try [fitting the parts to D major](docs/releases/v0.27.0.md).

## Checked scores

Run `mise run player` and open `build/player.html` to rehearse Glass House offline. Click notes, solo a voice, loop a range or slow down with an optional count-in.

Print a full score with `mise run run -- sheet examples/staff/copper-steps.staff score.html`, or add a part name after the output file. Open the standalone page and print to paper or PDF. The [notation guide](docs/notation.md) explains the symbols and limits.

Try [Copper Steps](examples/staff/copper-steps.staff), a four-part dance in D minor. The optional [staff language](docs/staff.md) checks key membership, explicit chromatic notes, playable ranges, polyphony and bar lengths before rendering. Ordinary `.loom` scores stay freeform.

[Glass House](examples/staff/glass-house.staff) uses additional [voice-leading rules](docs/counterpoint.md) for a duet. Run `mise run run -- motion examples/staff/glass-house.staff Reed Bow motion.csv` to examine its intervals and cadences.

[Sunroom](examples/staff/sunroom.staff) assigns a checked [chord progression](docs/harmony.md) to its bass and keys. Export a rehearsal chart with `mise run run -- chart examples/staff/sunroom.staff changes.csv`.

Try [four-part voicing](docs/voicing.md) with `mise run run -- voice examples/staff/cloister.choir cloister.staff`. Edit the resulting parts or render them directly.

```sh
mise run run -- check examples/staff/copper-steps.staff
mise run run -- render examples/staff/copper-steps.staff steps.wav
mise run test-staff
```

## Multitrack arrangement

Build the offline [visual Arranger](docs/arranger.md) with `mise run arranger` and open `build/arranger.html`. Edit the full Night Ferry session, loop a range, export stems or download a new mix.

Bounce [Night Ferry](examples/night-ferry/README.md), a 32-second original with six tracks, a swung Studio beat and moving stereo echoes.

```sh
mise run run -- timeline examples/night-ferry/night-ferry.mix
mise run run -- bounce examples/night-ferry/night-ferry.mix ferry.wav
mise run run -- bounce examples/night-ferry/night-ferry.mix hook.wav range 5.1.1 9.1.1
mise run test-mix
```

Use the [timeline guide](docs/timeline.md) to arrange recordings, scores and sampled sessions with overlapping clips, automation, markers and aligned stem exports.

## Studio

Run `mise run studio` and open `build/soundloom.html` in a browser. The file includes the WebAssembly engine, works offline and needs no server. Start with **Play** to hear Low tide. Toggle notes with a click, or shift-click to inspect a step. Open **Guide** for the keyboard and arrangement controls.

To package your own editable arrangement, run `mise run studio -- examples/jetty.loom`. The output is `build/session.html`. Pass a Studio project, tracker text, grid-compatible score or MIDI sketch. The page embeds every pattern and lane in the converted project, including muted and unused material.

**Save project** downloads all eight patterns as an editable `.slp` file, or `.slb` with samples. **Export WAV** writes the selected playback mode at 24 kHz. Save before closing. Studio projects and text scores are separate formats.

For the browser checks, install Chromium and run `mise run test-studio`. Set `CHROMIUM` to an alternate executable if needed. This runs the editor with isolated profiles and compares the resulting waveform against a CLI render.

## First render

```sh
mise run run -- inspect examples/lantern.loom
mise run run -- render examples/lantern.loom lantern.wav
mise run run -- midi examples/lantern.loom lantern.mid
mise run run -- pitch Db4
```

Choose a new output path each time. Both exporters require exclusive creation. Interrupted writes can leave partial files. Run `mise run oracle` from the repository root for an independent check of PCM tuning, silence, levels, example renders and MIDI bytes.

## Score

```text
tempo 144
triangle 32 C4+G4:24 Eb4+Bb4:18 F4+C5:6
square 12 -:6 G5:6 Eb5:12 -:6 Bb4:6 D5:12
```

Each line after the tempo starts a parallel track at beat zero. Use spaces as separators. Empty lines and lines beginning with a semicolon are ignored.

- Set tempo in quarter notes per minute from 30 to 300.
- Start a track with `triangle`, `pluck`, `square`, `pulse`, `saw`, `sine`, `organ`, `bell`, `pad` or `drums`, then volume from 0 to 100. Start low. Each chord tone gets the full track volume.
- Write notes from C0 through B7 with uppercase letters. Sharps and flats use `#` and `b`. A4 is 440 Hz.
- Join up to eight simultaneous pitches with `+`. A dash is a rest. A standalone `|` helps group phrases and takes no time.
- Each event lasts 24 ticks by default, one beat. Append `:1` through `:960` to change it. Eighth notes take 12 ticks, triplet eighths 8 and dotted eighths 18.

The sine uses a low-distortion integer approximation. Organ combines four harmonics, bell adds a fast-fading fifth harmonic and pad blends three detuned oscillators through a 100 ms fade-in. Studio uses the same voices.
The longest track sets the duration, including trailing rests. The mixer sums voices with short attack and release ramps and clips at signed 16-bit limits. Output is mono PCM at 16 kHz, streamed in blocks of 8,192 frames for up to 30 minutes. The oscillators can alias at high pitches.

MIDI export writes format 1 with a tempo track and up to 15 melodic channels. Track volume controls note velocity. Optionally append a MIDI program (1 to 128) to the instrument, such as `pluck:25`. Noncenter pan settings become MIDI controller 10 values.

A marker such as `x3` plays the preceding phrase three times total. It starts at the beginning of the track or just after the previous repeat marker. Counts run from 2 through 32.

## Patterns

Define a phrase once and place it with `@name`. Patterns may use earlier definitions. Expansion happens before rendering and MIDI export.

```text
tempo 120
pattern call E4:6 -:6 G4:12
pattern turn @call A4:12 G4:12
pluck 40 @turn x2
triangle 24 E2:48 A2:48
```

A score can have 64 tracks, 65,536 notes and 1,000,000 ticks. Stored patterns share another 65,536 notes.

Transpose a pattern by appending a semitone interval. For example, `@call^7` moves up a perfect fifth and `@call^-12` drops an octave.

Event velocity scales the track volume. Use `A4:12!40` for a half-beat at 40% of the current level. The range is 1 to 100. Omit it for full volume.

Set the output sample rate on a separate line after the tempo, for example `rate 44100`. The default is 16000 and the supported range is 8000 through 48000 Hz.

## Stereo

Append a pan position to any volume to switch the whole WAV to stereo. `pluck 32@0` sends the track left, `32@100` right and `32@50` equally to both channels. The mixer attenuates only the far channel, linearly. Unmarked tracks stay centered.

## Tempo changes

Write `at 96 88` on a separate line to change to 88 BPM at tick 96. Enter changes in increasing order and before the end of the music. All tracks follow the same clock, including notes held over the boundary. The WAV renderer accumulates tempo segments to nanosecond precision. MIDI stores the changes in the conductor track with microseconds per beat.

## Drum kit

Use a single `drums` track for percussion. It exports on MIDI channel 10. C2 is kick, D2 snare, D#2 clap, F#2 closed hat, A2 low tom and A#2 open hat. Duration gates the sound and velocity sets its level. Combine hits like `C2+F#2:12`. See [Afterglow](examples/afterglow.loom) for a stereo arrangement with a drum fill, transposed patterns and tempo changes.

Mix a saved Studio project with `mise run run -- mix project.slp output.wav`. This renders the playlist in stereo at 24 kHz with the same effects as Studio.

Studio exports MIDI for the active pattern or playlist. From the CLI run `mise run run -- perform project.slp output.mid` for the whole playlist. The file carries tempo, swing, repeated hits, gate times and per-lane velocities at 1,200 ticks per beat. Drum lanes share channel 10, so give each drum sound its own lane to avoid overlapping note-offs. Effects and master level apply to WAV only.

## Composing phrases

```text
tempo 120
pattern cell D4:8 F4:8 A4:8
let answer = chain(shift(cell, 7), rest(24))
let tune = repeat(chain(cell, answer), 4)
pluck 35 @tune
```

A `let` binding computes a pattern from earlier names. Use letters, digits and underscores, beginning with a letter or underscore. A phrase expression has up to 256 operations and 24 levels of nesting. `chain` appends phrases, `shift` transposes by semitones, `rest` takes ticks and `repeat` plays a phrase 1 through 128 times.

| Expression | Result |
| --- | --- |
| `reverse(p)` | Mirror notes and rests in time. |
| `crop(p, 24, 96)` | Extract ticks 24 through 95, trimming crossing notes. |
| `stretch(p, 3, 2)` | Multiply absolute boundaries by 3/2 and round down. The ratio uses integers 1 through 128. Zero-length results are rejected. |
| `gate(p, 75)` | Shorten each note to 75% of its duration, keeping at least one tick. Leave the phrase length intact. |
| `level(p, 70)` | Multiply every velocity by 70%, keeping at least 1. Both gate and level accept 1 through 100. |

Define functions to share a transformation between parts.

```text
tempo 120
pattern cell D4:8 F4:8 A4:8
def answer(x, interval) = chain(x, level(shift(x, interval), 70))
let tune = answer(cell, 7)
triangle 25 @tune x4
pluck 20 -:24 @tune^-12 x3
```

Arguments can be integers or phrases. Function definitions can reference earlier patterns and functions. Parameters are local to the function. Each expression permits up to 24 nested function calls and a work budget of one million units. Each instruction costs 100 units and each note produced by a primitive costs one more.

See [Estuary](examples/estuary.loom) for a transformation-based arrangement. Run `mise run run -- events examples/estuary.loom take.csv` to see its fully expanded notes grouped by track. Start frames are inclusive and end frames exclusive. Track numbering starts at one, and timing starts at zero.

## Export stems and excerpts

```sh
mise run run -- stem examples/chime.loom 1 harmony.wav
mise run run -- slice examples/chime.loom 6 36 middle.wav
```

Stems keep the full duration and channel layout so all tracks align on import. The slice command extracts a half-open tick range from the full mix. Crossing notes retain their oscillator phase and envelope, so an excerpt can begin or end above zero.

## Instrument patches

```text
tempo 90
patch silk organ 65 200 60 140
silk:17 24@45 D3+F3+A3:48 C3+E3+G3:48
```

A patch gives a built-in voice its own envelope. Attack and release take 1 through 10,000 ms. Decay takes 0 through 10,000 ms. Sustain sets the level after decay from 0 to 100 percent. All stages fit inside each note. When they would exceed the gate length, the renderer shortens them proportionally. Patches affect audio. Use a MIDI program after the patch name to choose a sound for MIDI export.

In Studio the **Envelope** section applies to one lane across all patterns. Attack and release range from 4 to 128 ms, decay from 0 to 508 ms, in 4 ms steps. Listen previews half a second at reduced level. Existing projects open with their original four-millisecond fades.

## Mixer automation

```text
tempo 90
pad 48 D3+F3+A3:96
volume 1 0=0 24=100 72=80 96=0
pan 1 0=10 96=90
```

Add a curve after the track it controls. The first number selects the track, starting at one. Use up to 512 increasing tick positions starting at zero. Volume multiplies the written level by a percentage and pan replaces the static position. The mixer interpolates in elapsed time and holds the last point. A pan curve enables stereo output.

In MIDI, volume uses expression controller 11 and balance uses controller 10. The exporter approximates each ramp in tick space with up to 64 changes per segment. Put breakpoints at tempo changes to follow elapsed-time interpolation more closely.

## Check levels

Try `mise run run -- meter examples/icehouse.loom` on [Icehouse](examples/icehouse.loom), a five-part arrangement using custom envelopes and moving pan positions. The meter reports each channel separately. Peak is the largest absolute sample before clipping. RMS and DC offset use the signed 16-bit samples you would hear. A nonzero clip count means the sum exceeded that range. Turn down the loudest tracks before exporting.

Use `mise run run -- normalize examples/chime.loom 90 balanced.wav` for two-pass peak normalization. Both channels receive the same gain before clipping. The target is 1 through 100 percent of 32,767. This changes peak level, not perceived loudness or dynamic range.

## Import a MIDI sketch

```sh
mise run run -- midi examples/chime.loom chime.mid
mise run run -- import chime.mid sketch.slp
```

Open the resulting project in Studio to edit it, or use **Open** on the MIDI file directly. The importer accepts Standard MIDI formats 0 and 1 up to 1 MiB with quarter-note timing and one tempo of 60 through 220 BPM. It places each note on the nearest sixteenth, caps duration at 252 steps and reports both adjustments. It allocates separate lanes for overlapping pitches and distinct source tracks. Overlapping copies of the same pitch on one channel within a track are ambiguous and rejected. The result can use eight lanes, eight unique bars and sixteen four-beat bars in all. Only the six kit keys are supported on channel 10. The importer approximates instruments, uses initial pan and ignores other controller data. Keep the source MIDI if you need the original performance.

## Tracker text

In Studio, choose **Tracker** to edit the current project as text. **Apply** updates the grid and live loop, or highlights the line to fix. **Save text** downloads the current draft. Use **Open** to load it again.

```sh
mise run run -- pack examples/low-tide.slt low-tide.slp
mise run run -- unpack low-tide.slp edit.slt
```

[Low tide](examples/low-tide.slt) is the complete Studio demo. Tracker text is an editable, lossless version of the binary project. Files use ASCII and are limited to 64 KiB.

1. `SL1` is followed by tempo, master level, swing, echo amount, echo steps, darken and drive.
2. `>ABCD` plays four bars in sequence. Letters A through H select stored patterns.
3. The next eight lines give lane number, voice, volume, pan, default key, mute (0 or 1), attack, decay, sustain and release. Voice IDs from 1 to 10 select triangle, square, pulse, saw, pluck, drums, sine, organ, bell and pad in order.
4. Each remaining line names a pattern and lane, such as `A4`, followed by sixteen steps. Dots denote rests. `F#4!80:75*2` plays F-sharp twice at velocity 80 with each gate held for 75 percent. Omit suffixes for velocity 90, gate 100 and one hit. Omitted rows are blank.

Use `G4~4` or set **Hold steps** to 4 to sustain a single note for one beat. Holds range from 2 to 252 steps. They cross playlist bar boundaries until the next attack on that lane or the end of playback. Gate scales the resulting duration. Holds and repeated hits are mutually exclusive.

## Piano roll

Choose a lane and open **Piano roll**. The keys on the left preview the lane voice. Click an empty square to place a note, drag horizontally to sustain it, or click a painted note to erase it. Shift-drag moves a note while preserving its gate and velocity. Drawing across existing starts replaces them. Each lane plays one pitch at a time. Use several lanes for chords.

## Keyboard input

Play the selected lane with **A W S E D F T G Y H U J K**. The first key uses the lane root. Drum lanes use **A S D F G H** for the six kit voices. Record loops the selected pattern. Each release snaps the note to nearby swung steps and replaces any attacks it covers. Starting a new note ends the previous one. Finish leaves playback running. Recording stops when the window loses focus.

## From score to grid

```sh
mise run run -- grid examples/jetty.loom jetty.slp
```

[Jetty](examples/jetty.loom) renders identically as a text score and a Studio project. Open the project in Studio to edit the arrangement. Each chord tone occupies a lane. The converter keeps built-in voices, level, pan, velocity and compatible envelopes. It requires one tempo, no automation, sixteenth-note boundaries and the Studio limits on lanes, notes and bars. It pads the final bar with silence and always plays in 24 kHz stereo. MIDI program numbers and the original source expressions stay in the score.

Use `mise run run -- transcribe jetty.slp recovered.loom` to write the audible playlist as a score. The output expands patterns and writes one track per active lane. Muted lanes and unused patterns stay in the project only. This command checks exact sample timing at 24 kHz. Set master to 100 and swing, echo, darken and drive to zero. A score supports one drum lane and up to 960 ticks per note. Timings that cannot be represented exactly produce an error. For unrestricted project editing use tracker text.

## Set lists

Run `mise run run -- setlist examples/shore.set` to print cue positions as CSV. The last row gives total length. Times use a common 24 kHz stereo timeline. A line such as `LowTide 80 2 -250 low-tide.slt` plays the named section twice at 80% with a 250 ms crossfade from the previous section. Use a positive number for silence before the section or zero to join directly. File paths are relative to the set list. Use .loom, .slt, .slp, .slb or .wav sources. Counts run from 1 through 32 and each repeat gets a cue. Sets support 128 sections, 60-second gaps, five-second fades and a total duration up to one hour.

Use `mise run run -- concert examples/shore.set show.wav` to write the set. WAV cue points and labels identify each start, including repeated takes. Transitions interpolate linearly from the outgoing section to the incoming one. The arranger renders scores in blocks and retains one complete Studio loop at a time. The previous section must have enough music left after its own fade-in to cover the next transition.

## Existing recordings

Use `mise run run -- info take.wav` to inspect the sample layout and frame count without reading the whole recording. Soundloom accepts mono or stereo RIFF/WAVE files with 8-, 16-, 24- or 32-bit integer PCM at 8,000 through 192,000 Hz, including PCM in WAVE_FORMAT_EXTENSIBLE. Float WAV, compressed audio and RF64 are unsupported. Run `mise run test-audio` for independent file-format checks.

The info command lists named cue positions and sampler loops. Frame numbers are zero-based. Displayed loop ranges exclude the final boundary, even though the WAV sampler chunk stores the last included frame. Loop type 0 plays forward, 1 alternates and 2 plays backward. A count of 0 means continuous repetition.

```sh
mise run run -- edit show.wav hit.wav trim 1s 2s reverse pad 20ms 0 clear root A3 cue 20ms Attack loop 300ms 900ms 0
mise run run -- info hit.wav
```

Use any subset of the options. Positions use whole frames, integer milliseconds (`ms`) or seconds (`s`), rounded down. First trim to [start, end), then reverse the retained frames if requested, then pad with digital silence. Options can appear in any order. Channel order, sample bits and the input format chunk survive unchanged.

Existing cues follow the sample they mark. Only complete loops survive a cut. Reversal flips forward and backward loops. Use `clear` to discard source markers and sampler tuning. Set `root` to a score pitch from C0 through B7 to assign the sampler unity note without changing the sound. New `cue AT NAME` and `loop START END PLAYS` entries use positions in the final output. Add several by repeating either option. Use identifier names up to 64 characters. Soundloom rebuilds cue IDs and writes labels, root tuning and whole-frame loops. It drops unrelated metadata, loop fractions, associations between loop IDs and cues, and sampler-specific data. Keep your original.

## Find and measure takes

```sh
mise run run -- render examples/intervals.loom notes.wav
mise run run -- analyze notes.wav 1s 1300ms
mise run run -- tune notes.wav 1050ms 200ms
mise run run -- spectrum notes.wav 1050ms 200ms
mise run run -- takes notes.wav quiet 48 80ms 10ms
mise run run -- takes notes.wav quiet 48 80ms 10ms note-
```

`analyze` streams the entire file or a start-to-end selection. Each channel reports the absolute frame of the first largest sample, peak and RMS in dBFS, crest factor in dB and DC as a percentage of full scale. Rail hits count samples at either endpoint of the valid-bit range. These can suggest clipping. A legal full-scale sample also counts. The stereo correlation removes DC, with −1 for reversed polarity and +1 for aligned channels. A constant channel makes correlation undefined. These are sample measurements without perceptual weighting or inter-sample peak estimation.

`tune` and `spectrum` take a start and **length**. The default window is the first 100 ms or the available frames if shorter. Choose 32 through 65,536 frames. Optionally append `mid`, `side`, `left` or `right` and an integer concert A from 400 to 480 Hz. The default is mid at A440. Mid averages stereo channels, side takes half the difference. A mono file supports mid and left.

Use a steady single note for tuning. Include more than two full periods. Clarity describes periodicity, with 1 for a perfect repeat. Chords, strongly shifting pitches and frequencies near Nyquist can give misleading readings. Spectrum ranks up to ten local maxima of a Hann-windowed FFT after subtracting DC. Peak levels estimate sinusoidal amplitude. A single tone can also produce lower peaks from window leakage.

`takes` prints CSV. Append a prefix to also write one file per region with a four-digit index, beginning at `0001.wav`. The output directory must already exist. Existing destinations stop the batch before writing. A later I/O failure may leave partial output.

* `quiet 48 80ms 10ms` requires both channels below −48 dBFS for 80 ms to split. Each take gets 10 ms of extra room where available. Overlapping margins divide a gap at its midpoint. Thresholds range from 1 to 144 dB below full scale. At most 4,096 detected takes fit.
* `cues` partitions the recording by distinct cue positions and keeps any intro before the first cue.
* `loops` copies each sampler loop in metadata order, preserving overlap. Each output contains a single pass in source order and keeps enclosed markers.

## Change rates and sequence recordings

`mise run run -- resample original.wav 48000 delivery.wav` changes the sample rate while keeping channel layout and valid bits. Rates range from 8,000 to 192,000 Hz. The duration and each marker position round independently to the nearest output frame. Collapsed loops disappear. Cues beyond the last sample after rounding move to that sample. Metadata follows the same rules as `edit`.

Conversion uses a Blackman-windowed sinc filter with a cutoff at 89% of the lower Nyquist frequency. The support grows with the downsampling ratio. Table phases interpolate for uncommon rate pairs. Endpoint samples extend beyond the recording for filtering. Values round to the nearest representable sample with hard saturation and no dither. Filtering can raise peaks. Leave headroom and use `analyze` on the output. Matching rates bypass filtering.

A set can also read WAV directly. Use a relative filename ending in `.wav`. Sections read in blocks and map source frames to 24 kHz. Mono goes to both sides. A selector before the path chooses a region on the **source** timeline.

```text
Room 80 1 0 @1s..3500ms live room.wav
Return 90 2 -200 @cue:Chorus concert.wav
Kick 65 4 0 @loop:1 kit.wav
```

A cue label must be unique and contain no spaces. The region stops at the next greater cue position or EOF. Sampler loop numbers start at one in file order. Sections read forward and follow the set's play count regardless of sampler flags. The concert export contains only section cues. See [the remix example](docs/releases/v0.11.0.md) for a complete session.

## Sample instruments

Bind one short WAV per lane. Start from any Studio project and pick lane numbers 1 through 8. This example replaces the Jetty lead with the third note of the intervals exercise.

```sh
mise run run -- render examples/intervals.loom row.wav
mise run run -- edit row.wav a.wav trim 1s 1375ms root A4 loop 50ms 300ms 0
mise run run -- grid examples/jetty.loom jetty.slp
mise run run -- bind jetty.slp 5 auto a.wav lead.slb
mise run run -- bank lead.slb
mise run run -- mix lead.slb song.wav
mise run studio -- lead.slb
```

Open `build/session.html` to play or edit the sampled arrangement. The session contains the entire grid and up to eight five-second samples converted to 24 kHz mono 16-bit. A stereo source uses the average of both channels. The binding persists through Undo, Redo and tracker edits. Loading a new project replaces the whole session.

Specify a pitch in place of `auto` to set the playback root. Automatic assignment uses the sampler unity note if present or the lane key otherwise. Fractional tuning is ignored. The first surviving WAV loop sustains until the gate ends, regardless of its stored repeat count. A backward loop reverses playback from the end of the sample. With no loop, playback stops at the end of the sample or gate, whichever comes first. The lane still controls its envelope, level and pan. Pitched playback uses linear interpolation. Large upward shifts may alias.

Use `bind` again with a session as input to add or replace an instrument. Other operations include

```sh
mise run run -- extract lead.slb 5 converted.wav
mise run run -- unbind lead.slb 5 synth.slp
mise run run -- strip lead.slb grid.slp
mise run run -- unpack grid.slp editable.slt
mise run run -- pack editable.slt updated.slp
mise run run -- regrid lead.slb updated.slp revised.slb
```

Extract writes the complete converted sample with tuning and loop metadata. Unbinding restores the lane synth. Use a `.slp` suffix when removing the final sample, otherwise `.slb`. MIDI exports use the underlying synth voices and contain no sample data. Keep the session when exchanging tracker text or MIDI.

## Edit samples in Studio

Select a lane and choose **Load sample** or **Edit sample**. Drop a WAV into the dialog or use **Open WAV**. Studio accepts the integer PCM layouts supported by the CLI up to 8 MiB and five seconds per input. The first valid loop and root note are used where present. The browser importer accepts a single sampler metadata chunk.

Drag in the top half of the waveform to adjust the nearest trim edge. In Loop or Ping-pong mode, use the lower half for sustain boundaries. The four fields use zero-based frame positions after conversion to 24 kHz. Ends are exclusive. **Snap to zero** searches up to five milliseconds either way for a sign change. Preview uses the lane envelope at the sample root. It lasts up to five seconds. **Apply sample** commits the changes together. **Use synth** removes the sample from the lane. Undo restores it.

**Save cut** downloads the current trimmed audio in playback order, with updated root and loop points, even before applying edits. The command-line equivalent is `mise run run -- bake lead.slb 5 cut.wav`. Bake omits the lane envelope, mix effects and transposition. To keep all source frames and editing controls, save the whole session.

## Process recordings

```sh
mise run run -- response notes.wav examples/clean.fx 320
mise run run -- audit notes.wav examples/clean.fx
mise run run -- process notes.wav examples/clean.fx master.wav
mise run run -- album examples/clean.fx a.wav first.wav b.wav second.wav
```

[Mastering recipes](docs/processing.md) combine gain, width, filters, gate, compression, fades, peak or RMS normalization and dither. Audit simulates the final quantization. Batch runs independent jobs. Album applies one shared normalization gain across all files.
