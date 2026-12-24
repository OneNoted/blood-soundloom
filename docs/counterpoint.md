# Voice leading

A [checked staff](staff.md) can also hold its parts to rules of melody and counterpoint. None of them is on by default, since each is a choice about a style. Start with one or two and listen. Add a `rule` line before the first part, after the key and meter. You can use up to 128 rules. Names refer to parts declared as mono or with a voice count of one.

## Read the motion

```sh
soundloom motion examples/staff/glass-house.staff Reed Bow
```

The report divides the duet at every attack or release, retaining windows when both voices sound. The first column is the start in absolute ticks and the second is the exclusive end. The next columns give both pitches, their signed difference in semitones, the interval class, motion, both source locations and the local figure. Intervals use pitch classes so enharmonic equivalents match. A twelfth counts as a fifth. A negative distance means the named upper part has crossed below the lower.

An entry begins a span of shared sound. A gap in either voice starts a new entry. Stationary means neither pitch changes, even with a reattack. Oblique means one pitch holds while the other moves. Voices moving in opposite directions are contrary. A move in the same direction is parallel when both travel the same number of semitones, otherwise similar.

## Check a melody

- `rule leap Reed 7` limits consecutive notes to seven semitones apart. Rests interrupt the connection.
- `rule recover Reed 6` requires a leap of six semitones or more to lead directly into a step of one or two semitones in the opposite direction. A rest or the end of the piece leaves the leap unresolved.
- `rule leading Reed` requires any pitch one semitone below the tonic to rise one semitone on the next attack without a gap. It also checks borrowed leading tones in a minor key.

## Check a pair

- `rule spacing Reed Bow 5 24` keeps the difference between the two pitches within the inclusive interval from five semitones to two octaves. Use zero as a lower limit to allow unisons.
- `rule parallels Reed Bow` checks similar and parallel motion between successive perfect fifths or successive octave equivalents, including unisons. It allows opposite motion and repeated pitches.
- `rule consonance Reed Bow 24` checks every quarter note. Each accent that both parts cover must sound a unison, third, fifth, sixth or octave. The check includes sustained intervals. Perfect fourths count as dissonant here.
- `rule dissonance Reed Bow 24` restricts every dissonant interval, including those between accents. The neighboring windows must be contiguous consonances. A weak passing tone moves one or two semitones in the same direction on each side. A neighbor returns to the previous pitch. Both require the other voice to hold the same note throughout and must end by the next accent. A suspension must start on an accent with a held preparation, then descend one or two semitones over a held counterpart by the next accent. Reattacking the preparation breaks the hold.

Metric steps must divide the bar exactly. The first accent is the first full downbeat after any pickup. Applying both metric rules disallows accented suspensions.

## Mark a cadence

Write `rule cadence Reed Bow authentic` to check the final bar, or `rule cadence Reed Bow half 4` to check the end of the fourth written bar. A pickup counts as bar one. Both voices must approach without a gap, attack together and sound through the boundary. The named upper voice must arrive at or above the bass.

| Style | Bass | Upper voice |
| --- | --- | --- |
| authentic | Dominant up a fourth or down a fifth to tonic | Tonic from one semitone below or two above |
| plagal | Subdominant down a fourth or up a fifth to tonic | Repeat tonic or step down from degree four to three or six to five |
| half | Tonic, major second or perfect fourth to dominant | Finish on a major dominant triad tone |

The bass targets use perfect fourths and fifths relative to the tonic. A plagal upper voice uses the declared scale's third and sixth. Cadence checks only examine two outer voices. Other harmony, balance, articulation and performance choices remain open.

## A rehearsal exercise

Run `soundloom check examples/staff/open-fifths.staff`. The two parts move in parallel fifths on the first change. The leading tone then drops away from the tonic and the final note misses the requested authentic cadence. Change the reed line to `| G4 F4 B4 C5`. This passes all three rules. Try a different repair, or remove the parallel rule if that colour suits the music.
