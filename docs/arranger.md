# Arranger

The arranger shows a [`.mix` file](timeline.md) as a timeline of clips. [Open it in the browser](https://onenoted.github.io/blood-soundloom/arranger/) with [Night Ferry](../examples/night-ferry/README.md), a song of 32 seconds, or make a page with a mix of your own. The page holds all recordings and works offline.

## Try a different entrance

1. Choose **Crossing** on the ruler and press **Play**. Keys, bass, spray, kit and lead meet here. Pause with the transport.
2. Select the purple lead clip and press **Use clip**. Choose **Lead** under **Listen & export**. Enable **Loop** to listen to just that stem over that interval.
3. Set **Fade in** to 12000 and **Apply**. The first beat of the lead now fades in. Use **Undo** and **Redo** to compare.
4. Choose **Full mix** and **Whole song**, click **Harbor**, then play the opening. The meter reports the peak before saturation and the number of clipped channel samples across the selected output. Lower Master if needed.
5. Use **Save SLX** to download the complete session. **Open** reads that file again. **Export WAV** writes the current listening selection and its markers.

## Editing the tape

The ruler uses bars. Click it or the empty area of a lane to locate the cursor. Drag a clip to move it to a new time or track. Drag the edges to trim. Hold Shift to ignore the grid. Alt-drag the body to slide source audio inside a fixed window. Overlaps stack on the screen and sum in the mix. Repositioning can extend the song. Set Length to remove extra trailing silence.

Clip numbers follow declaration order. Use the Clip menu for short or overlapping regions. Position, trims, fade lengths and selection endpoints use stereo frames at 24,000 frames per second. Out points are exclusive. **Apply** changes all fields together. **Add source here** places the entire selected source at the cursor on the chosen track. **Duplicate** repeats the current clip immediately after itself. **Split** divides at the cursor and keeps fades intact. It refuses to cut inside either fade. Delete keeps at least one clip. Undo history holds 64 edits and clears on Open.

The two track sliders control level and pan. M mutes a track and S solos it. The yellow line shows level automation. Pick a point to seek there and load its level and pan. Write at the cursor to replace or insert a point. Erase later points before deleting the origin. Marker positions can also follow the cursor. The [timeline guide](timeline.md) describes the mix math.

Playback renders the selected output when you press Play. Edits stop playback. Switch between a full mix and a single track to audition isolated stems even when muted. Choose the same interval for each stem to keep their waveforms aligned.

## Bring your own sources

```sh
soundloom page examples/overlap.mix overlap.html
soundloom convert examples/overlap.mix session.slx
soundloom page session.slx session.html
soundloom convert examples/overlap.mix expanded.mix
```

Keep your edits in SLX files. Use the [mix language](timeline.md) to add new assets, tracks or markers. A frozen session records every declared source once, including unused sources. Edits to the original recordings require a fresh freeze. **Save MIX** and a conversion from `.mix` to `.mix` produce frame-addressed text with expanded repeats. Keep that file alongside the original mix so relative paths resolve. The text points to the original files, which `soundloom render` needs. Check asset paths when working with files from others.

The editor allows four minutes of declared audio and four minutes of arranged duration. The command line has room for an hour. Text export is limited to 512 KiB. For dense sessions keep SLX copies. Playback and WAV export use signed 16-bit stereo at 24 kHz. A browser may resample for the audio device.
