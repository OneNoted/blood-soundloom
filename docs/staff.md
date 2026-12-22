# Checked staves

Use a `.staff` file when you want the compiler to enforce an ensemble's written constraints. Write a regular `.loom` for free timing or unconstrained pitch. Both formats use the same synthesizer, timing engine and pattern language.

```text
tempo 102
key D minor
meter 3/4 pickup 12
pattern turn A4:12 Bb4:12 A4 F4
part Reed mono A3 D5 organ 25@65
| A4:12
| @turn
| E4:60 ?C#4:12
| D4:60
part Bass mono A1 D3 sine 32@40
| -:12
| D2:48 F2
| A1:72
| D2:60
```

Save as `duet.staff`. Run `mise run run -- check duet.staff`, then `mise run run -- render duet.staff duet.wav`. The two parts enter together on the same timeline. The bass waits through the pickup. At the end, C sharp rises to D over a change of bass. The question mark acknowledges a note outside the declared natural minor key.

## Declarations

Use spaces between words. Empty lines and lines beginning with a semicolon are ignored. Put tempo before other sound or pattern declarations. The prelude accepts the ordinary score's `tempo`, `rate`, `at`, `patch`, `pattern`, `def` and `let` lines. Declare a key and meter before the first part.

- `key ROOT MODE` uses a capital note letter with an optional sharp or flat. Choose major, minor, harmonic-minor, dorian, phrygian, lydian, mixolydian or locrian. Spelling is enharmonic. Always write actual pitches. A G major signature checks F sharp and flags F natural.
- `meter N/D [pickup TICKS]` takes a numerator from 1 to 32 and a power-of-two denominator through 32. A quarter note lasts 24 ticks. A pickup must be shorter than a full bar. Include the remaining ticks in a shortened final bar. The pickup counts as bar one.
- `part NAME VOICES LOW HIGH INSTRUMENT LEVEL` starts a pitched part with a unique identifier. Choose mono or a number from 1 to 8. LOW and HIGH are inclusive. Use an ordinary instrument or custom patch, optional MIDI program and level with optional pan. Put unpitched percussion on a separate arrangement track.

## Bars

Begin each bar with `| ` on its own line. Parts must have the same number of bars, including silent ones. Use `-:72` for a rest spanning 6/8. A chord advances the cursor once. Each of its pitches counts toward the part's voice limit. A chromatic permission applies to exactly one written note, such as `A3+?C#4+E4:72`. It never expands the range.

Refer to patterns with `@name`, including semitone transposition as in `@turn^5`. The checker reads the expanded result at each call site. Put repeats in the pattern definition. If a borrowed note is needed, spell it out directly in the bar. Permissions cannot be attached to a pattern call. This edition uses one key and one meter throughout.

## Diagnosing a part

```sh
mise run run -- check examples/staff/unrehearsed.staff
```

The example intentionally fails. In line 6, change `C#5:12` to `?C#5` to authorize the leading tone and fill a quarter note. In line 7, remove the extra B flat from the monophonic melody. Move the low B flat in line 11 up one octave. A checked file can still sound unbalanced. Listen to the result and check levels independently.

```sh
mise run run -- check examples/staff/copper-steps.staff steps.loom
mise run run -- origins examples/staff/copper-steps.staff map.csv
mise run run -- render examples/staff/copper-steps.staff steps.wav
mise run run -- analyze steps.wav
mise run test-staff
```

The optional output of check is a free score retaining patterns and sounds. It drops constraints and local permissions. Keep editing the staff for continued checking. The CSV lists one row per note in the order of the events command. Line, byte column and bar start at one. Tick is relative to that bar, while start and end are absolute ticks. An end tick is exclusive. Expanded notes point at the pattern reference.

Files can contain up to 1 MiB and share the score engine's limits. Malformed declarations or unparseable tokens stop the checker immediately. For well-formed music with rule violations, it reports a count and up to 32 locations. MIDI, audio and frozen sessions do not carry the checking rules.

Use the optional [voice-leading rules](counterpoint.md) to check melodic leaps, two-part motion, dissonance treatment and selected cadences.

Use a [harmony group](harmony.md) to check a chord progression against the sounding notes of chosen parts. Chart and MIDI exports keep chord changes aligned to the score.

## Ties

Write `~:12` to continue the previous attack for another eighth note. Use `~` for 24 ticks. Plain scores and patterns use the same syntax. A continuation can begin a bar when a note sounds at the end of the preceding bar. A rest or an explicit repeat boundary (`x2`) ends eligibility. Written continuations count toward the staff limit of 65,536 pitched heads and each displayed pitch counts toward the sheet limit. The performance and origins table keep one attack per pitch. See [Late Light and ties](releases/v0.26.0.md).
