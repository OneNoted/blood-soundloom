# Lantern Waltz

Start with the finished recording if you have the rehearsal kit. Open `play.html` in a browser to hear the full score or solo a part. It works offline. Open the numbered PDFs for the players or the unnumbered PDF for the full score. The MIDI and MusicXML versions let you bring the same notes to other instruments or notation software. The WAV keeps the sound of the four original patches.

## Hear the draft

From the Soundloom project directory, run `mise run rehearse` and open the local address it prints. Choose **Workshop · Lantern Waltz** in the editor. If the editor is hidden, press **Edit**. Leave **All parts** selected.

This is a 24-bar waltz in E-flat major. Bass takes beat one. Keys answers on the other two beats, usually with a longer first stroke. The bell sound in Glass carries fragments from Air into the next bar. The middle eight ease back from 116 to 110 bpm. The return is quicker and the final two bars slow in steps.

The draft has five reported problems. All the bars add up, every instrument can play its notes and the pitches belong to the key. What went wrong?

1. Press **Hear 1–2** on the first message. Listen for Air dropping into the accompaniment and then jumping up sixteen semitones. Choose **Find repairs**. Try C5 and Eb5. Both close the gap to the top note, and both put enough space between Air and Bass. C5 moves by step from Bb4 and leaves a fifth to G5. Eb5 divides the ascent into two smaller leaps. Choose **Apply** beside Eb5 for the published version.
2. On the first remaining message, hear bars 6–8. The D at the end of bar seven leads to F. Try Eb5 in place of F5. The melody rises by a semitone to meet the bass arrival on E-flat. That one change satisfies both the leading-tone rule and the cadence. Apply it.
3. Hear bars 17–19 and solo Keys and Bass together. The chart asks for Gm7 but the keyboard plays Eb4 where the seventh belongs. Try F4. Apply the change and reset the mixer. Choose **All** in the transport to return to the whole piece.

Try changes as often as you like. **Try** plays a temporary version with the current speed, mix and click. **Hear** plays the written version. A solo can hide the difference if the changed part is silent. **Apply** edits the text. Undo and redo let you revisit the choice. Save text at any stage. The checked exports become available when the last issue clears.

## Repeat from the command line

Run these commands from the repository after installing the pinned tools. Use fresh output filenames.

```sh
mkdir -p build
mise run run -- suggest examples/staff/lantern-draft.staff build/opening.csv 1
mise run run -- resolve examples/staff/lantern-draft.staff build/opening.staff 1 2
mise run run -- resolve build/opening.staff build/cadence.staff 1 1
mise run run -- resolve build/cadence.staff build/ending.staff 1 1
mise run run -- check build/ending.staff
cmp build/ending.staff examples/staff/lantern-waltz.staff
```

The final numbers for `resolve` are the issue and the choice, both starting at one. Issues are numbered again after each edit. Run `suggest` on any intermediate file to see its current choices. Rows include the part, bar, zero-based tick within the bar, source line and byte column, original MIDI key, both pitches and remaining issue count.

## Write your own exercise

Use `rule` and `harmony` declarations to describe a specific musical goal. The checker can enforce a leap limit or a cadence. Your ears decide whether the phrase works.

The search considers one literal pitch at a time near the problem. It stays in the key and declared range, moves at most one octave and avoids duplicate chord pitches. Every trial runs the musical checks again. It must remove the selected problem and leave fewer issues, each at a previously reported rule and location. The list shows up to three options, favoring fewer outstanding issues and then smaller changes. Expand pattern calls before seeking edits inside them. A rhythm change or several coordinated edits can be necessary even when the list is empty.

Search is limited to 32 outstanding issues, 32 rules, 2,048 notes and 16 candidate notes near the selected issue. Structural problems such as incomplete bars still need fixing before listening.

Run `mise run lantern` to build the complete kit in `build/lantern-waltz.zip`. For another checked composition use `mise run kit -- examples/staff/glass-house.staff`. The output is a ZIP in `build/` named after the score. Rebuilding replaces that ZIP. Printing requires Chromium on your path or a `CHROMIUM` executable setting.
