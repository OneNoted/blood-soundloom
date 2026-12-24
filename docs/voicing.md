# Four-part voicing

Soundloom fills in harmony parts from a chord chart when it reads a `.choir` file. The result is a plain [checked staff](staff.md) you can revise by hand.

```sh
soundloom convert examples/staff/cloister.choir cloister.staff
soundloom render cloister.staff cloister.wav
soundloom convert cloister.staff cloister.mid
soundloom motion cloister.staff Soprano Bass
```

Cloister has four voices and a separately written bell part. Try changing the first soprano pitch from A4 to F4 and compare the inner parts. They can change several chords away from the edit. In the [score editor](editor.md), choose **Cloister template** and press **Voice** to do the same.

## Start a template

```text
tempo 90
key C major
meter 4/4
rule leap Bass 7
rule parallels Lead Bass
rule cadence Lead Bass authentic
harmony hold Bass Tenor Alto Lead
chords C:48 F
chords G7:48 C
part Bass mono C2 C4 sine 24
| *
part Tenor mono G2 G4 organ 16
| *
part Alto mono C3 C5 organ 16
| *
part Lead mono G3 G5 bell 18
| G4 A4
| B4 C5
```

Save as `verse.choir`, then use `soundloom convert verse.choir verse.staff`. The command checks the resulting staff before writing it. A template with stars needs this step before it can play.

Use [hold harmony](harmony.md) with exactly four monophonic parts, named in ascending order. Each participating range may span up to two octaves. Other parts use ordinary measured notes. Their music passes through unchanged.

A single `| *` row fills the entire part. To pin any pitches, write one row per bar. A star on its own row covers all the chords of that bar. Otherwise supply one pitch or star for each chord. Use bare pitches such as C5, without durations, dynamics or permission marks. Each pitch takes its duration from the chart. Under a silent symbol, use either a star or a dash. The generated score labels any borrowed notes explicitly with question marks and uses the scale's letter names where possible.

## How a solution is chosen

For each change the search enumerates strictly ascending placements in range. The lowest voice supplies the written bass. The full chord must sound, with doublings allowed. A ninth chord requiring five distinct pitches needs a different chart or a manually written arrangement. The gap above the bass is limited to 19 semitones, and each higher adjacent pair to 12.

The search respects written leap, leading-tone, spacing, parallel and cadence rules within the group. Further checks, including dissonance, leap recovery and rules involving outside parts, run on the chosen realization. If those final checks fail, no file is written. Another path could pass. Pin the affected pitches and try again.

The cost of a path is the sum of two quantities.

- For each sounding pitch, twice its absolute distance in semitones from the center of the declared range.
- For each voice moving between connected chords, four times its squared semitone motion. Silence breaks this connection.

Dynamic programming keeps the least expensive reachable path to each placement. Equal costs favor the first encountered pitch combination in ascending order. This criterion rewards small movements and comfortable registers. It doesn't predict which setting you will prefer.

A template supports 512 changes, up to 960 ticks each. Search stops above 500,000 potential transitions. Pin more notes or narrow ranges if a long score reaches this budget. A placement error means the chord itself has no legal arrangement. A transition error means no reachable previous placement can lead into the next one under the selected rules, or a terminal resolution is still outstanding.
