# Harmony groups

A [staff](staff.md) can assign a chord progression to part of the ensemble. The checker reads the pitches those parts play, including notes in transposed patterns and notes held across a change. It compares the written harmony with the realized pitch classes and lowest pitch. A melody outside the group can move independently.

```text
tempo 104
key C major
meter 4/4
harmony hold Bass Keys
chords C:48 G7/B
chords C
part Bass mono C2 C4 sine 24
| C3:48 B2:48
| C3:96
part Keys 3 E3 G5 organ 15
| E4+G4:48 D4+F4+G4:48
| E4+G4:96
part Tune mono C4 C6 bell 14
| G4 E4 D4 B4
| C5:96
```

The first chord has C in the bass and E and G on the keyboard. In the next chord the bass steps down to B, supplying the third of G7. Try changing that B to G. The checker asks for a B and identifies the mistaken bass note and the chord that required the inversion.

## Write the changes

Declare a single `harmony MODE PART [PART ...]` before the parts. Add one `chords` row for each bar, including any pickup and shortened closing bar. Use spaces as separators. Every symbol except the last needs an explicit length in ticks. The final symbol fills the remaining time if you omit its length. Write `-` for silence. Each bar must add up exactly.

A root is a capital letter with an optional sharp or flat. Append a suffix to choose the required tones. The table gives offsets in semitones from the root. Intervals can sound in any octave. Add a slash and a chord tone to specify an inversion. The root must be lowest unless you write an inversion. Non-chord pedals go in a separate part outside the group.

| Suffix | Semitones |
| --- | --- |
| none | 0 4 7 |
| m | 0 3 7 |
| dim | 0 3 6 |
| aug | 0 4 8 |
| 5 | 0 7 |
| sus2, sus4 | 0 2 7 or 0 5 7 |
| 6, m6 | 0 4 7 9 or 0 3 7 9 |
| 7, maj7 | 0 4 7 10 or 0 4 7 11 |
| m7, mMaj7 | 0 3 7 10 or 0 3 7 11 |
| dim7, m7b5 | 0 3 6 9 or 0 3 6 10 |
| add9 | 0 4 7 14 |
| 9, maj9, m9 | 7, maj7 or m7 plus 14 |

Doublings are fine. Omissions, substitutions and extra pitch classes fail the comparison. A chord symbol doesn't grant permission for a pitch outside the staff key. Authorize the individual written tone as usual, for example `?F#2` under `D7/F#` in F major.

## Pick the timing policy

For lead sheets and extracted solo lines, write `harmony chart` without any part names. The checker validates the chord names and total duration of every bar. Pitch matching is disabled in this mode, so a soloist can follow the symbols without playing the full harmony. To validate an accompaniment, replace that declaration with one of the groups below.

- **hold** checks the entire sounding interval. Any attack or release can trigger a new comparison. A missing note after a short gate is an error.
- **anchor** checks the pitches sounding at the first tick of each symbol. Voices can continue to move until the next change.
- **broken** collects the union of all tones sounding anywhere in the interval. Use it for arpeggios or staggered entrances. The lowest note anywhere in that span supplies the inversion.

Silence covers the full duration in every mode. Checks use note events regardless of gain. They do not measure the acoustic effects of attack, release or the listening environment. The checker reports at most one mismatch per symbol, up to 32 diagnostic locations.

## Take a chart to rehearsal

```sh
mise run run -- chart examples/staff/sunroom.staff changes.csv
mise run run -- midi examples/staff/sunroom.staff sunroom.mid
mise run run -- render examples/staff/sunroom.staff sunroom.wav
```

Chart CSV includes the original symbol, bass and tones using sharp names, written location, absolute ticks and exact sample frame positions. Endpoints are exclusive. The MIDI conductor carries chord symbols as markers alongside tempo events, with the written time signature at tick zero. The pickup occupies the beginning of the file. The track names come from the staff parts. Export MIDI directly from the staff to retain this metadata. Compiling to an ordinary score removes the chart and checking rules.

Use the [four-part voicing command](voicing.md) to turn a chord chart and any fixed pitches into complete editable staff parts.
