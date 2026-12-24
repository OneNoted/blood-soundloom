# Mastering recipes

A `.fx` file is a list of steps for one or more recordings. Start from [clean.fx](../examples/clean.fx).

```sh
soundloom render examples/intervals.loom notes.wav
soundloom audit examples/clean.fx notes.wav
soundloom master examples/clean.fx notes.wav clean.wav
```

`audit` tells what the recipe would do, including rounding and dither, without writing anything. Each nonblank line gives one instruction. Separate fields with spaces. A line beginning with `;` is ignored. Decimals accept up to two fractional digits. Durations use integer frames, milliseconds (`ms`) or seconds (`s`) at the source rate.

## Stages

Soundloom runs up to 32 stages from top to bottom. Intermediate values can exceed full scale. Each stage keeps its own history across blocks. State resets between recordings. All stages preserve the original frame count, sample rate and channel layout.

| Example | Effect |
| --- | --- |
| `gain -3.25` | Add a constant −120 to +36 dB on every channel. |
| `width 125` | Multiply the stereo difference by 125%. Use 0 for mono on both outputs or 100 to preserve width. Stereo only, maximum 200. |
| `fade 5ms 35ms smooth` | Fade in and out using linear, sine or smooth curves. Use zero to skip an edge. Overlapping fades multiply. |
| `highpass 35` | Reduce low frequencies, with optional Q after frequency. |
| `lowpass 7000 0.9` | Reduce high frequencies. Larger Q increases resonance. |
| `notch 60 15` | Remove a narrow band around 60 Hz. |
| `eq 320 0.8 -1.5` | Adjust a bell band at 320 Hz with Q 0.8 and −1.5 dB gain. Range −24 to +24 dB. |
| `compress -14 2 15ms 100ms` | Threshold in dBFS, ratio, attack, release. Here every 2 dB over −14 becomes 1 dB at steady state. |
| `gate -52 40 1ms 60ms 25ms` | Threshold in dBFS, attenuation in dB, opening time, hold and closing time. The gate starts closed. |

All filters are second-order. Frequencies start at 5 Hz and must stay below half the sample rate. Q ranges from 0.1 to 50. Low-pass and high-pass default to 1/√2. `soundloom response examples/clean.fx notes.wav --at 320` prints the combined gain of filters, constant levels and stereo width at 320 Hz. Leave `--at` out for a table in semitone steps starting at 10 Hz. The side column predicts how a stereo difference signal would respond.

Both dynamics stages detect the largest absolute channel sample and apply one shared gain. Thresholds range from −96 to 0 dBFS. Ratio ranges from 1 to 100. Gate depth ranges from 0 to 120 dB. Once open, the gate stays open until the level falls about 3 dB below the threshold for longer than the hold time. Attack and release smooth linear gain with a one-pole time constant. Zero means immediate. There is no lookahead. Use normalization or lower the final gain for headroom.

## Final levels and export

Use at most one normalization line after the stages and at most one output line at the end.

```text
normalize rms -18 -1
output 16 dither 147
```

This aims for −18 dBFS combined RMS while keeping the sample peak at or below −1 dBFS before quantization. A loud transient can force a lower RMS. Use `normalize peak -1` for peak alone. The process measures the complete chain first, then renders a second pass with fresh state. Silence stays at unity gain. The RMS measurement averages squared values across channels and time. It does not use loudness weighting or silence gating.

Output widths are 8, 16, 24 and 32 bits. Omit the output line to preserve the input format and precision. The optional dither seed ranges from 1 through 4294967295. Each file starts the same repeatable triangular sequence. Dither adds up to one quantization step of noise, including during silence. Final values round to the nearest sample and saturate at the representable endpoints. The report counts samples requiring saturation, which differs from `levels` counting all rail hits.

## Multiple recordings

```sh
soundloom render examples/chime.loom one.wav
soundloom render examples/jetty.loom two.wav
soundloom master examples/clean.fx one.wav one-out.wav two.wav two-out.wav
soundloom master examples/clean.fx one.wav track1.wav two.wav track2.wav --album
```

`master` takes 1 to 128 pairs of files. It normalizes each file by itself, or with `--album` gives all of them the same gain. The RMS calculation for an album weights tracks by duration after averaging the channel energies. Higher rates and additional channels carry no extra weight. Individual gate, filter and compressor histories always restart per file.

Each file must support the complete recipe. For example, a 7 kHz low-pass requires a rate above 14 kHz on every input. An existing output or invalid recipe stops the batch before writing. Use distinct new paths. A later I/O failure can leave completed or partial files. WAV metadata follows the same rules as the edit command.
