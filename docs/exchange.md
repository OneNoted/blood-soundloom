# MIDI and MusicXML

## Write MIDI

```sh
soundloom convert examples/afterglow.loom afterglow.mid
soundloom convert examples/staff/sunroom.staff sunroom.mid
soundloom convert examples/low-tide.slt low-tide.mid
```

A score becomes a format 1 file with a tempo track and up to 15 melodic channels, plus channel 10 for drums. Track volume sets the velocity, pan is controller 10 and volume curves are controller 11, with up to 64 steps for each stretch of a curve. A staff also carries its part names, its meter and its chords as markers. Effects and envelopes stay behind.

A Studio project writes its whole playlist with swing, repeated hits and gate times. All drum lanes share channel 10, so give each drum its own lane.

## Read MIDI

```sh
soundloom convert examples/chime.loom chime.mid
soundloom convert chime.mid sketch.slp
```

A MIDI file becomes a [Studio](studio.md) project. Studio also opens it directly. It can have format 0 or 1, 1 MiB and one tempo from 60 to 220. Notes move to the nearest sixteenth, and the result has to fit into eight lanes, eight different bars and sixteen bars in all. Instruments are approximated and most controllers are ignored, so keep the original.

## Write MusicXML

```sh
soundloom convert examples/staff/blue-hour.staff blue.musicxml
soundloom convert examples/staff/sunroom.staff horn.musicxml --part Horn
```

Notation programs open the file for page layout and engraving. Each part has a clef that suits its register, the key signature and the meter. Long notes are tied, triplets and swung pairs get brackets, and a pickup is measure zero. Chords and tempo changes stand in the first part, also when you export only one. Dynamics come from the velocities.

## Read MusicXML

```sh
soundloom info examples/staff/rain-glass.musicxml
soundloom convert examples/staff/rain-glass.musicxml rain.staff
soundloom check rain.staff
soundloom render rain.staff rain.wav
```

The result is a [checked staff](staff.md) in which every part has a name, a number of voices and a range that covers what it plays. Notes outside the key are marked as allowed. Chord names become a `harmony chart`. Parts sound as `sine` unless the file names an instrument that Soundloom knows.

Prepare the file like this:

- Uncompressed MusicXML, partwise, in concert pitch, up to 16 MiB
- One line of music for each part, not two staves in one
- One key and one meter, with repeats, grace notes and cue notes written out
- Lengths that are whole multiples of 1/24 of a quarter note

Otherwise Soundloom says what is in the way and writes nothing. Tempo and dynamics are rounded to whole numbers. Lyrics, slurs and layout are skipped without a message.
