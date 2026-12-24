# Lantern Waltz

A waltz for four parts, written as a draft with five mistakes. Three changes repair it.

## Hear the draft

[Open the draft in the score editor](https://onenoted.github.io/blood-soundloom/editor/#example=Workshop%20%C2%B7%20Lantern%20Waltz). If the panel with the text is hidden, press **Edit**. Leave **All parts** selected.

This is a 24-bar waltz in E-flat major. Bass takes beat one. Keys answers on the other two beats, usually with a longer first stroke. The bell sound in Glass carries fragments from Air into the next bar. The middle eight ease back from 116 to 110 bpm. The return is quicker and the final two bars slow in steps.

The draft has five reported problems. All the bars add up, every instrument can play its notes and the pitches belong to the key. What went wrong?

1. Press **Hear 1–2** on the first message. Listen for Air dropping into the accompaniment and then jumping up sixteen semitones. Choose **Find repairs**. Try C5 and Eb5. Both close the gap to the top note, and both put enough space between Air and Bass. C5 moves by step from Bb4 and leaves a fifth to G5. Eb5 divides the ascent into two smaller leaps. Choose **Apply** beside Eb5 for the published version.
2. On the first remaining message, hear bars 6–8. The D at the end of bar seven leads to F. Try Eb5 in place of F5. The melody rises by a semitone to meet the bass arrival on E-flat. That one change satisfies both the leading-tone rule and the cadence. Apply it.
3. Hear bars 17–19 and solo Keys and Bass together. The chart asks for Gm7 but the keyboard plays Eb4 where the seventh belongs. Try F4. Apply the change and reset the mixer. Choose **All** in the transport to return to the whole piece.

Try changes as often as you like. **Try** plays a temporary version with the current speed, mix and click. **Hear** plays the written version. A solo can hide the difference if the changed part is silent. **Apply** edits the text. Undo and redo let you revisit the choice. Save text at any stage. The checked exports become available when the last issue clears.

## Repeat from the command line

```sh
soundloom suggest examples/staff/lantern-draft.staff 1
soundloom resolve examples/staff/lantern-draft.staff opening.staff 1 2
soundloom resolve opening.staff cadence.staff 1 1
soundloom resolve cadence.staff ending.staff 1 1
soundloom check ending.staff
cmp ending.staff examples/staff/lantern-waltz.staff
```

The final numbers for `resolve` are the issue and the choice, both starting at one. Issues are numbered again after each edit. Run `suggest` on any intermediate file to see its current choices. Rows include the part, bar, zero-based tick within the bar, source line and byte column, original MIDI key, both pitches and remaining issue count.

## Write your own exercise

Use `rule` and `harmony` declarations to describe a specific musical goal. The checker can enforce a leap limit or a cadence. Your ears decide whether the phrase works.

The search considers one literal pitch at a time near the problem. It stays in the key and declared range, moves at most one octave and avoids duplicate chord pitches. Every trial runs the musical checks again. It must remove the selected problem and leave fewer issues, each at a previously reported rule and location. The list shows up to three options, favoring fewer outstanding issues and then smaller changes. Expand pattern calls before seeking edits inside them. A rhythm change or several coordinated edits can be necessary even when the list is empty.

Search is limited to 32 outstanding issues, 32 rules, 2,048 notes and 16 candidate notes near the selected issue. Structural problems such as incomplete bars still need fixing before listening.

`soundloom kit examples/staff/lantern-waltz.staff lantern-waltz.zip` packs the finished score [for a rehearsal](notation.md#take-it-to-a-rehearsal).
