# Timelines

Each `.mix` file places clips on a 24 kHz stereo timeline. A source names a file. A track groups overlapping placements under one set of mixer controls. You can play one source on several tracks or use a different recording for every clip.

```text
clock 144 4
source pulse chime.loom
track west 80 12
track east 60 88
play west pulse 0 repeat 3 2b
play east pulse 1b repeat 3 2b fade 30ms 120ms
mark Start 0
mark Reply 1b
```

This is [Overlap](../examples/overlap.mix), and [Night Ferry](../examples/night-ferry/README.md) is a whole song. The two tracks alternate starts one beat apart. Each source lasts two beats. The last beat belongs to the east track alone. Look at it first, then render it, one track of it or a few beats.

```sh
soundloom info examples/overlap.mix
soundloom render examples/overlap.mix all.wav
soundloom render examples/overlap.mix east.wav --track east
soundloom render examples/overlap.mix four.wav --from 1b --to 5b
```

`info` lists each clip with its exclusive end frame, source trim positions, gain and fade lengths. The last row gives the entire duration. `render` reports the largest summed sample before limiting and counts samples outside the 16-bit range. Lower master or track levels if the count is not zero.

## Time

The optional first instruction `clock BPM BEATS` sets 30 through 300 quarter notes per minute and 1 through 16 beats per bar. The default is 120 BPM in four. Source scores and Studio sessions retain their own tempo. Set the project clock to match the sources when you want beat alignment.

| Position | Meaning at 120 BPM |
| --- | --- |
| `12000` | Frames at 24 kHz, half a second |
| `250ms` | A quarter second |
| `3s` | Three seconds |
| `2b` | Two quarter notes |
| `18t` | Eighteen score ticks, a dotted eighth |
| `3.2.4` | Bar three, beat two, fourth sixteenth |

Use whole numbers. Bar addresses count from one. Other positions start at zero. Every clip onset rounds down to the containing frame after spacing is added, so a repeating beat keeps its phase at fractional frames per beat.

## Sources and tracks

Use one instruction per line. Separate fields with spaces. Blank lines and lines beginning with `;` are ignored. Names are case-sensitive identifiers up to 48 characters.

* `source NAME FILE` declares a relative .loom, .slp, .slb, .slt or .wav file. Paths may contain spaces. WAV supports the same selectors as [set lists](sets.md), such as `source groove @loop:1 drums.wav`, `source pre @cue:Intro band.wav` and `source hit @20ms..1s room mic.wav`. These selectors address the original WAV before conversion. Subsequent clip trims address the converted selection.
* `track NAME LEVEL PAN` creates a mixer track. Set level from 0 to 200% and pan from 0 (left) through 50 (center) to 100 (right). Pan attenuates only the opposite side. Append `mute` or `solo` if needed. If any tracks are soloed, only soloed tracks play in the full mix.
* `master 80` sets the final level to 80%. The default is 100 and the maximum is 200.
* `length 32b` fixes the end and can add trailing silence. Every clip must fit. Omit length to end at the last clip.
* `mark Hook 9.1.1` adds a named cue to the output WAV. A partial recording keeps only enclosed cues and adjusts them to the new origin.

## Placing clips

Use `play TRACK SOURCE AT` after declaring both names. Add any of these options in any order, once per instruction.

* `trim START END` plays the specified span of the source. It includes the start, excluding the end.
* `gain PERCENT` sets the clip level from 0 to 200.
* `fade IN OUT` applies linear fades of the specified durations on the trimmed clip, with zero to disable either fade. Overlapping fades multiply.
* `repeat COUNT SPACING` plays the clip COUNT times at the given start-to-start interval. Clips may overlap, including on the same track.

`ride Lead 0=80,50 4b=100,20 8b=60,85` moves the fader and pan continuously. Each point gives time, level multiplier and pan. The first point must be at zero, with later points in increasing order. After the last point the settings hold. A multiplier of 100 leaves the track level unchanged. A pan of 50 preserves the track balance. Other values shift it by the difference from 50, clamped to the available range.

## Stems and limits

A stem (`--track`) includes that track's fades, ride and master gain. It ignores mute and solo status. Isolated tracks add up sample-for-sample to the full mix when the same tracks are enabled and neither the stems nor the sum clip. `--from` and `--to` accept the same positions as a clip and go together with `--track`. The clock, effects and envelopes follow the original timeline.

The timeline supports up to one hour, 32 tracks, 128 sources, 2,048 expanded clips, 256 markers and 512 automation points per track. Text is limited to 512 KiB. Non-WAV source files total at most 16 MiB and 262,144 score notes. Studio sources total at most four minutes before repeats. Reused material can be cached in memory. Long WAVs stream in blocks. Each source renders to 16-bit stereo before track summation. A clipped source must be fixed in the original file.

To move clips by hand, open the mix in the [arranger](arranger.md).
