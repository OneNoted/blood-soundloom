# Set lists

A `.set` file joins whole pieces into one stereo recording at 24 kHz.

```sh
soundloom info examples/shore.set
soundloom render examples/shore.set show.wav
soundloom info show.wav
```

`info` prints the start of every section without rendering anything. The recording has a cue with a name at each of them.

```text
Intro 80 1 0 chime.loom
Middle 90 2 -500 low-tide.slt
Outro 75 1 250 lantern.loom
```

A line has a name, a level in percent, how often to play it, a transition and a file. The transition is in milliseconds: `250` waits a quarter of a second, `-500` fades from the previous section into this one for half a second, and `0` joins them directly. A section must be long enough for the fades on both of its ends.

Files are relative to the set and may be `.loom`, `.slt`, `.slp`, `.slb` or `.wav`. Counts go up to 32, pauses up to 60 seconds, fades up to five seconds. A set can hold 128 sections and last an hour.

## Pieces of a recording

A selector before a `.wav` file takes a part of it.

```text
Room 80 1 0 @1s..3500ms live room.wav
Return 90 2 -200 @cue:Chorus concert.wav
Kick 65 4 0 @loop:1 kit.wav
```

Times count in the original recording. `@cue:Chorus` goes from that cue to the next one, and its name has to be unique and without spaces. `@loop:1` is the first sampler loop in the file.

Here is one from beginning to end.

```sh
soundloom render examples/intervals.loom row.wav
soundloom edit row.wav marked.wav --cue 1s:High --cue 1500ms:Last --loop 50ms:300ms
cat > remix.set <<'SET'
Low 80 2 0 @loop:1 marked.wav
High 90 1 -40 @cue:High marked.wav
Finish 75 1 -40 @1500ms..2s marked.wav
SET
soundloom info remix.set
soundloom render remix.set remix.wav
```
