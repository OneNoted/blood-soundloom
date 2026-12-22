import csv
import subprocess
import tempfile
import xml.etree.ElementTree as ET
from fractions import Fraction
from pathlib import Path


def run(*args):
    subprocess.run(["transfusion", "run", "--", *args], check=True)


def decode(part):
    expected = []
    opened = {}
    tick = 0
    tempos = []
    cues = []
    measures = []
    divisions = int(part.findtext("measure/attributes/divisions"))
    assert divisions == 24
    for measure in part.findall("measure"):
        origin = tick
        for direction in measure.findall("direction"):
            at = origin + int(direction.findtext("offset", "0"))
            tempos.append((at, int(direction.find("sound").get("tempo"))))
        for harmony in measure.findall("harmony"):
            at = origin + int(harmony.findtext("offset", "0"))
            cues.append((at, harmony.findtext("kind"), harmony.findtext("bass/bass-step")))
        tuplet = False
        beams = set()
        for note in measure.findall("note"):
            duration = int(note.findtext("duration"))
            nominal = {"whole":96, "half":48, "quarter":24, "eighth":12, "16th":6, "32nd":3}[note.findtext("type")]
            actual = int(note.findtext("time-modification/actual-notes", "1"))
            normal = int(note.findtext("time-modification/normal-notes", "1"))
            expected_length = Fraction(nominal * normal, actual)
            if note.find("dot") is not None:
                expected_length *= Fraction(3, 2)
            assert duration == expected_length
            if note.find("chord") is None:
                start = tick
                tick += duration
            assert tick == start + duration
            for mark in note.findall("notations/tuplet"):
                assert (mark.get("type") == "stop") == tuplet
                tuplet = not tuplet
            for beam in note.findall("beam"):
                rank = int(beam.get("number"))
                if beam.text == "begin":
                    assert rank not in beams
                    beams.add(rank)
                if beam.text == "end":
                    beams.remove(rank)
                if beam.text == "continue":
                    assert rank in beams
            if note.find("rest") is not None:
                continue
            key = "C D EF G A B".index(note.findtext("pitch/step")) + int(note.findtext("pitch/alter", "0"))
            key += 12 * (1 + int(note.findtext("pitch/octave")))
            velocity = int(note.get("dynamics"))
            ties = [t.get("type") for t in note.findall("tie")]
            assert ties == [t.get("type") for t in note.findall("notations/tied")]
            if "stop" in ties:
                prior = opened.pop(key)
                assert expected[prior][1] == start
                expected[prior][1] = tick
            else:
                prior = len(expected)
                expected.append([start, tick, key, velocity])
            if "start" in ties:
                opened[key] = prior
        assert not tuplet and not beams
        measures.append(tick-origin)
    assert not opened
    return expected, measures, tempos, cues


def check(root, name, lengths, tempo_map, selected=""):
    score = Path("examples/staff") / (name+".staff")
    prefix = root / (name+selected)
    music, events = prefix.with_suffix(".musicxml"), prefix.with_suffix(".csv")
    run("musicxml",score,music,*([selected] if selected else []))
    run("events",score,events)
    document = ET.parse(music).getroot()
    assert document.tag == "score-partwise"
    specs = {e.attrib["id"]:e.findtext("part-name") for e in document.findall("./part-list/score-part")}
    parts = document.findall("part")
    assert len(specs) == len(parts) == (1 if selected else 4)
    if selected:
        assert list(specs.values()) == [selected]
    rows = list(csv.DictReader(events.read_text().splitlines()))
    for index, part in enumerate(parts):
        notes, bars, tempos, cues = decode(part)
        assert bars == lengths
        assert tempos == (tempo_map if index == 0 else [])
        if index == 0 and name == "sunroom":
            assert len(cues) == 21 and cues[2] == (144, "dominant", "G")
        expected = [[int(r[f]) for f in ("start_tick","end_tick","key","velocity")] for r in rows if "P"+r["track"] == part.get("id")]
        assert notes == expected
    restored = prefix.with_suffix(".staff")
    report = prefix.with_suffix(".restored.csv")
    run("fromxml",music,restored)
    run("events",restored,report)
    imported = list(csv.DictReader(report.read_text().splitlines()))
    wanted = [r for r in rows if "P"+r["track"] in specs]
    if selected:
        for row in wanted:
            row["track"] = "1"
    assert imported == wanted
    if not selected:
        original_midi = prefix.with_suffix(".original.mid")
        imported_midi = prefix.with_suffix(".imported.mid")
        run("midi",score,original_midi)
        run("midi",restored,imported_midi)
        assert original_midi.read_bytes() == imported_midi.read_bytes()


def check_fixture(root):
    external = Path("examples/staff/rain-glass.musicxml")
    restored = root/"rain.staff"
    events = root/"rain.csv"
    run("fromxml",external,restored)
    run("events",restored,events)
    rows = list(csv.DictReader(events.read_text().splitlines()))
    assert [int(r["key"]) for r in rows] == [62,65,69,70,67,70,72,69,67,65,63,62,58]
    assert all(r["pan"]=="40" and r["gain"]=="25" for r in rows)
    assert rows[0]["velocity"]=="85" and rows[11]["start_tick"]=="216"
    text = restored.read_text()
    assert "tempo 102" in text and "at 216 84" in text
    assert "key Bb major" in text and "chords Bbmaj7" in text
    bad = root/"off-grid.musicxml"
    bad.write_text(external.read_text().replace("<duration>240", "<duration>241", 1))
    output = root/"wrong.staff"
    result = subprocess.run(["transfusion","run","--","fromxml",bad,output],text=True,capture_output=True)
    assert result.returncode == 2 and "Alto_Reed measure 1" in result.stderr and not output.exists()


with tempfile.TemporaryDirectory() as folder:
    root = Path(folder)
    check(root, "copper-steps", [12]+[72]*15+[60], [(0,114)])
    check(root, "sunroom", [96]*16, [(0,112),(768,116),(1344,104)])
    check(root, "sunroom", [96]*16, [(0,112),(768,116),(1344,104)], "Horn")
    check(root, "blue-hour", [96]*8, [(0,90),(384,96),(672,82)])
    check(root, "late-light", [120]*12, [(0,96),(480,102),(960,90),(1320,83)])
    check(root, "lantern-waltz", [72]*24, [(0,116),(576,110),(1152,121),(1584,106),(1656,88)])
    check_fixture(root)
    print("MusicXML timing, pitch, velocity, hand-written input, restored events and MIDI bytes matched")
