# Night Ferry

A 16-bar arrangement at 120 BPM. The reel starts with an organ and bell over F♯ minor, D major, A major and E suspended harmony. Plucked sixteenths answer from the right. A swung two-bar Studio pattern enters in bar three. The bass and a doubled sine melody arrive in bar five. The echo track reuses the melody 18 ticks later with a separate pan ride.

```sh
soundloom info examples/night-ferry/night-ferry.mix
soundloom render examples/night-ferry/night-ferry.mix ferry.wav
soundloom render examples/night-ferry/night-ferry.mix crossing.wav --from 5.1.1 --to 9.1.1
soundloom render examples/night-ferry/night-ferry.mix bass.wav --track Bass
```

The song lasts 32 seconds. The cues Harbor, Crossing, Current and Lights are eight seconds apart, and the mix peaks at -3.27 dBFS. You can also [open it in the arranger](https://onenoted.github.io/blood-soundloom/arranger/).

For a new drum pattern, run `soundloom page examples/night-ferry/kit.slt kit.html`, change a few hits on that page and choose Tracker to save the text. Put the file next to the timeline and change the `source kit` line to point to it.
