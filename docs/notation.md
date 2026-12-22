# Print a score

```sh
mise run run -- sheet examples/staff/copper-steps.staff copper-steps.html
mise run run -- sheet examples/staff/copper-steps.staff strings.html Strings
mise run run -- sheet examples/staff/sunroom.staff horn.html Horn
```

Open an HTML file locally, then use your browser's print command. Select paper or PDF and disable browser headers and footers. The document carries all of its vector symbols. It needs no scripts, music fonts or server. The source filename supplies the title. Hyphens and underscores become spaces. Use the spelling of a part declaration to print an individual part.

The score is checked before layout. A malformed bar, a pitch outside a part's range, or a broken voice-leading or harmony rule prevents printing. Use `check SCORE.staff` to see the same diagnostics without creating a document. Realize a [voicing template](voicing.md) with `voice` first.

## Reading the sheet

- Bar numbers start at one, including any pickup. Each system holds up to four complete measures. The design uses more horizontal space for dense chords and short notes. Every staff in a system shares the same time columns.
- Tempo marks use quarter notes per minute. Written chord symbols and tempo changes appear above the staves. Part sheets retain those marks.
- Treble and bass clefs follow the mean pitch of the part. An 8 above the treble clef raises the sounding pitch one octave. An 8 below the bass clef lowers it one octave.
- The key appears in the heading. The score writes sharps and flats at individual notes, including repeats. Natural signs cancel earlier alterations in the measure. When a pitch needs an unavailable double accidental the writer uses an enharmonic equivalent.
- Consecutive single notes of the same short length share a beam within a beat. Compound eighth and sixteenth meters with six or more units grouped in threes use dotted beats. Chords, unequal lengths and rests break the beam.
- Standard whole through thirty-second values and their integral dotted durations have conventional shapes. Other durations use a diamond head or a numbered rest with a tick count. For example, `8t` lasts one third of a quarter note. Each quarter has 24 ticks. Soundloom preserves exact timing without inferring ties or tuplet brackets.

Printing supports up to eight displayed parts, 512 bars and 16,384 displayed notes. A very dense single bar scales down to fit. Individual parts can be easier to read in a large ensemble. The engraving represents written pitches and durations, with no markings for dynamics, timbre or envelope settings. Use audio or MIDI alongside it.

Run `mise run test-sheet` with Chromium installed to compare pitch and frame data with the events command and print a temporary multipage PDF. Set `CHROMIUM` to a different Chromium executable if needed.
