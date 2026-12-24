# The score editor

[Open the editor in the browser](https://onenoted.github.io/blood-soundloom/editor/), or write a page with your own score in it:

```sh
soundloom page examples/staff/sunroom.staff sunroom.html
```

The page is one file with the checker, the engraver and the synthesizer. It works offline and sends nothing anywhere. **Edit** hides and shows the panel with the text, which starts hidden on a small screen.

## Change notes

Choose Glass House and click the first note. You hear it, its place in the text is marked, and the panel shows pitch, length and velocity. From there you can

- move it by semitones or octaves, or type a pitch
- add a pitch to make a chord, or remove one from it
- turn it into a rest, or a rest into a note
- change its length, or split it at a tick
- allow a pitch outside the key with **?**

A note can come from a [pattern](scores.md#phrases). **Expand this pattern call** writes the pattern out in this one place, and the other places keep using it.

**Tie to previous** joins two notes of the same pitch, also across a bar line. **Reattack** separates them again, and **Find attack** goes to the note where the sound begins. **Tied split** divides a long note without a new attack. Late Light has examples in bar two.

Undo goes back 32 steps.

## Repair a draft

Choose **Exercise · Pitch and meter**. The four messages say what is wrong, and most of them have a button that fixes it:

1. **Allow C#5** permits the leading tone in the reed.
2. **Fill with rest** completes a short bar.
3. **Remove** takes the second note from a part for one voice.
4. **Use C2** brings a low note into the range of the bass.

If the bars and pitches are fine and only a [rule](counterpoint.md) or a [chord](harmony.md) is broken, you can play the draft. **Hear** plays the bars around the place, **Find repairs** lists up to three notes to change, **Try** plays one of them, and **Apply** writes it into the text. [Lantern Waltz](workshop.md) goes through such a draft.

## Change the key

Open **Key & register** and choose a key. The table shows how far each part would move and where it would end up. A key marked × is out of reach for somebody, and the message says for whom.

**Together** moves all parts by the same interval. **Fit each part** lets each part find its own octave, as long as the rules between the parts still hold. High Wire is a good one to try: together it cannot go to D major, fitted it can.

```sh
soundloom keys examples/staff/high-wire.staff --policy fit
soundloom rekey examples/staff/high-wire.staff high-d.staff D --policy fit
soundloom register examples/staff/sunroom.staff bright.staff Keys 1
```

Policies are `together`, `fit`, `up` and `down`. `register` moves a single part by octaves, with a minus for down. A change that breaks a rule is refused and writes nothing.

## Save

- **Save text** saves the score or the draft
- **MIDI** and **MusicXML** save the notes for [other programs](exchange.md)
- **Player** saves a [practice page](notation.md#practise-with-the-page) without the editor
- **Save WAV** records what you hear: the selected bars, your mix, speed and click

Everything but the text waits until the draft has no mistakes left.

A link can carry a score. **Copy link** on the [front page](https://onenoted.github.io/blood-soundloom/) makes one, and the editor opens it too.
