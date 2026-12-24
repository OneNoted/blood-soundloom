# Recordings

Soundloom reads mono and stereo WAV files with 8, 16, 24 or 32 bit integers at 8,000 to 192,000 Hz. It does not read floating point, compressed audio or RF64.

```sh
soundloom render examples/intervals.loom notes.wav
soundloom info notes.wav
```

`info` shows the format, the cues and the sampler loops without reading the whole file. Positions count from frame zero.

## Cut and mark

```sh
soundloom edit notes.wav hit.wav --from 1s --to 1500ms --reverse --lead 20ms --root A3 --cue 20ms:Attack --loop 100ms:300ms
soundloom info hit.wav
```

Use any of the options, in any order. A time is a number of frames, `20ms` or `3s`. The cut comes first, then the reversal, then the silence in front (`--lead`) and at the end (`--tail`). New cues and loops count in the finished recording. `--loop 100ms:300ms:4` plays four times, without a number it never ends.

Cues follow the sample that they mark, and loops survive if the cut keeps all of them. `--clear` forgets both. `--root` tells samplers which note the recording is. Bit depth and channels stay as they are, other metadata is dropped.

## Measure

```sh
soundloom levels notes.wav --from 1s --to 1300ms
soundloom tune notes.wav --from 1050ms --length 200ms
soundloom spectrum notes.wav --from 1050ms --length 200ms
```

`levels` tells the peak, RMS, crest factor, DC offset, samples at full scale and how alike the two channels are. These are plain sample values, not loudness units, and peaks between samples are not estimated.

`tune` finds the pitch of a single steady note. Clarity is 1 for a sound that repeats perfectly, and low values mean that the answer is a guess. `spectrum` lists the ten strongest partials. Both listen for a tenth of a second unless you give a `--length`, to the average of both channels unless you ask for `--channel left`, `right` or `side`. `--a4 442` changes the concert pitch.

## Split into takes

```sh
soundloom split notes.wav --by 48:80ms:10ms
soundloom split notes.wav --by 48:80ms:10ms --into note-
```

The first command lists the takes, the second also writes `note-0001.wav` and so on. `48:80ms:10ms` cuts where both channels stay below -48 dBFS for 80 ms and leaves 10 ms of room around each take. `--by cues` cuts at the cues, `--by loops` copies every loop.

## Change the sample rate

```sh
soundloom resample notes.wav delivery.wav 48000
```

Rates go from 8,000 to 192,000 Hz. The filter is a windowed sinc that ends at 89 percent of the lower Nyquist frequency. It can raise peaks a little, so leave headroom. Cues and loops move along.

For filters, compression and loudness see [mastering recipes](processing.md).
