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

## Practice with the page

```sh
mise run player
mise run player -- examples/staff/copper-steps.staff Strings
```

Open `build/player.html`. The first command builds Glass House, the second replaces the page with the Strings part of Copper Steps. Use a copy of the page if you want to keep both. The score, synthesis engine and every part's playback data travel in the same file. No network or server is needed.

Click an individual note to preview its pitch and locate it in the score. Click an empty measure to start a range. Shift-click a later measure to select the inclusive end. You can also use the bar selectors. **Loop** repeats the range. **All** returns to the whole piece. Use **Play** to listen and pause. Space also toggles playback when the page itself has focus.

The playhead follows sounding notes. Clear **Follow the music** to scroll independently. The clock reports position in the original score, even when practicing slowly. Narrow screens can scroll the paper horizontally.

Set **Speed** anywhere from 40% to 160% without transposing the music. The browser renders the selected interval on Play. Changing levels, click or speed pauses playback. The click follows the meter and tempo map. Count-in plays one or two measures at the tempo where you start and stays out of the exported file. It uses 60% volume when the main click is off. Choose a count of one minute or less.

**S** solos a part and **M** mutes it. You can combine solos. A player built for a single printed part starts with that part soloed. **Reset** enables all the parts and restores their levels. The print command uses only the visible notation. For a play-along, reset the parts, mute the visible line and use **Save WAV**. The download includes the selected bars, mix, speed and any enabled click.

The rehearsal plan supports up to 30 minutes and 512 bars. Each playback or download can render up to 11,520,000 frames at the selected speed, eight minutes at 24 kHz. Choose shorter ranges for longer works. `mise run test-player` checks isolated headless Chromium at desktop and mobile widths and compares browser audio against native renders.

## Engraving

Run `mise run run -- musicxml examples/staff/sunroom.staff build/horn.musicxml Horn` to write the horn line with chord cues. Omit Horn for all parts. In the rehearsal editor choose **MusicXML** for the visible selection. The [MusicXML guide](releases/v0.24.0.md) describes the rhythm and signature conventions.

## Opening an existing part

Choose Open in the [rehearsal editor](rehearsal.md) or run `mise run run -- fromxml examples/staff/rain-glass.musicxml build/rain.staff`. The [import guide](releases/v0.25.0.md) covers supported MusicXML, timing and conversion limits.

Since 0.26 the [tie editor](releases/v0.26.0.md) supports complete pitched chords across barlines in both MusicXML directions.
