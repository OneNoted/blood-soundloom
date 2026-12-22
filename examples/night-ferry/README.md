# Night Ferry

A 16-bar arrangement at 120 BPM. The reel starts with an organ and bell over F♯ minor, D major, A major and E suspended harmony. Plucked sixteenths answer from the right. A swung two-bar Studio pattern enters in bar three. The bass and a doubled sine melody arrive in bar five. The echo track reuses the melody 18 ticks later with a separate pan ride.

```sh
mise run run -- timeline examples/night-ferry/night-ferry.mix
mise run run -- bounce examples/night-ferry/night-ferry.mix ferry.wav
mise run run -- info ferry.wav
mise run run -- bounce examples/night-ferry/night-ferry.mix crossing.wav range 5.1.1 9.1.1
mise run run -- bounce examples/night-ferry/night-ferry.mix bass.wav track Bass
```

The complete bounce lasts 32 seconds. The Harbor, Crossing, Current and Lights cues are eight seconds apart. The mix should peak around −3.27 dBFS without clipping.

For a new drum pattern, run `mise run studio -- examples/night-ferry/kit.slt`. In Studio, change a few hits and open Tracker to save the edited text. Keep the new file next to the timeline and change the `source kit` line to point to it. Try a four-bar variation by updating the Kit placements to repeat every 16 beats.
