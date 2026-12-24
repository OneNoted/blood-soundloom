# The rehearsal editor

Run `mise run pages` and open `build/rehearsal.html`. To start on a file of your own, use `build/soundloom page examples/staff/sunroom.staff sunroom.html`. The top **Edit** button hides or reveals the panel on small screens.

The page is a single file with the score checker, the engraver and the synthesizer in WebAssembly. It works offline, needs no server and sends nothing anywhere. Use the browser's Open and download controls for your own files.

## Hear and change a phrase

Choose Glass House. Click the first printed note. Its preview sounds, the editor locates the token in the text, and the Selection panel shows the pitch, duration and velocity. Set velocity to 60 and listen to the opening again. Undo restores the previous accent. Shift buttons move in semitones. The question mark toggles permission to borrow a pitch outside the current key. Key changes and a newly shifted pitch can require a new permission.

Use Add to join a pitch to a written chord. Remove deletes only the selected pitch, leaving a rest when the last note goes. Rest replaces the entire chord. Set a tick count and choose Split here to reattack at that point. Both pieces keep the original velocity. The total length stays the same. A written rest also accepts a pitch. Timings produced by pattern expressions may contain implicit gaps.

When a note comes from a pattern, choose Expand this pattern call first. The other occurrences keep referring to the original pattern. The expansion spells out the notes, chords, gaps and velocities in that one call. A note held beyond the ordinary 960-tick limit expands to tied values.

## Work through a rehearsal problem

Select **Exercise · Pitch and meter**. The latest playable page dims while a draft has structural errors. The source remains available. Choose the diagnostic text to jump to the problem. The checker updates after typing pauses or when you press Check.

1. Choose **Allow C#5** to borrow the leading tone in the reed line.
2. Fill the missing ticks with a rest.
3. Remove the extra chord member from the monophonic part.
4. Choose **Use C2** to bring the low note inside the declared bass range.

The checked page returns. Try changing the bass to Bb2 instead and compare the two versions. For a second challenge, **Exercise · Voice leading** has parallel fifths and an unfinished cadence. Try the marked bars in the player, then edit the text or compare the proposed pitches. The [counterpoint guide](counterpoint.md) gives one possible solution.

If the bars, parts and pitches are playable, you can rehearse a draft that fails musical rules. **Hear** plays the bars around an issue. **Find repairs** offers up to three pitch changes. **Try** plays one without editing. Choose **Apply** to commit it to your score. A new review renumbers any remaining issues. The [Lantern Waltz workshop](workshop.md) demonstrates using this with a four-part score.

## Keep the music

Use **Save text** for the editable score or an unfinished draft. Undo and redo retain up to 32 changes in the open page. Switching examples starts a new history. Downloads are new files. Nothing overwrites the original.

The **Voice** button realizes [four-part templates](voicing.md). Select Cloister template, choose Voice, then edit the resulting notes. Undo restores the template. The selected part menu switches the printed line and its solo. MIDI exports the entire checked staff. Player downloads a standalone [rehearsal page](notation.md) for the visible score, with all parts available. It opens with default practice settings. Use Save WAV to take your current mix, selected bars, click and speed.

The editor uses the same notation and practice limits as the standalone player. Split large works into movements if needed. `mise run test-pages` exercises the editor in an isolated headless Chromium profile.

## Ties

Choose **Late Light** and select a held note in the second bar. Use Find attack to change its pitch or Reattack to separate the two written notes. A Tied split divides a note rhythmically while keeping the envelope open. See [ties](releases/v0.26.0.md).

## Find a key

Open **Key & register** to compare declared and played ranges. A × marks a blocked key. Select it for the reason. Choose Fit each part to try independent octave placement. The [transposition guide](releases/v0.27.0.md) walks through High Wire. The report command is `keys INPUT.staff --policy fit`, with `together`, `fit`, `up` or `down`. Apply a choice with `rekey INPUT.staff OUTPUT.staff TONIC --policy fit`.
