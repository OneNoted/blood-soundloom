import csv
import subprocess
import tempfile
import wave
from pathlib import Path


def run(*args, expected=0):
    p = subprocess.run(["transfusion", "run", "--", *map(str, args)], capture_output=True, text=True)
    assert p.returncode == expected, p
    return p.stderr if expected else p.stdout


def pitch(key):
    names = "C C# D D# E F F# G G# A A# B".split()
    return names[key % 12] + str(key // 12 - 1)


def inspect_score(root):
    staff = Path("examples/staff/copper-steps.staff")
    source = staff.read_text().splitlines()
    plain = root / "copper.loom"
    assert "notes 228" in run("check", staff, plain)
    origins = root / "origin.csv"
    events = root / "score.csv"
    checked = root / "plain.csv"
    run("origins", staff, origins)
    run("events", staff, events)
    run("events", plain, checked)
    assert events.read_bytes() == checked.read_bytes()
    places = list(csv.DictReader(origins.read_text().splitlines()))
    notes = list(csv.DictReader(events.read_text().splitlines()))
    assert len(places) == len(notes) == 228
    names = ["Piper", "Mallets", "Strings", "Bass"]
    borrowed = 0
    for where, note in zip(places, notes):
        assert names[int(note["track"])-1] == where["part"]
        row = source[int(where["line"])-1]
        token = row[int(where["column"])-1:].split()[0]
        bar = int(where["bar"])
        start = (0 if bar == 1 else 12 + (bar-2)*72) + int(where["tick"])
        assert start == int(where["start"]) == int(note["start_tick"])
        assert where["end"] == note["end_tick"]
        assert int(note["end_tick"]) <= min(1152, 12 + (bar-1)*72)
        key = int(note["key"])
        assert where["pitch"] == pitch(key)
        if key % 12 not in {2,4,5,7,9,10,0}:
            assert "?C#" in token
            borrowed += 1
    assert borrowed == 6


def reject_and_repair(root):
    broken = Path("examples/staff/unrehearsed.staff")
    for cmd in ["check","render","midi","grid","events","origins"]:
        out = root / cmd
        report = run(cmd, broken, out, expected=2)
        assert not out.exists()
        assert "6:7 Reed bar 2 tick 24" in report and "?C#5" in report
        assert "add -:12" in report and "simultaneous" in report and "try C2" in report
    fixed = root / "rehearsed.staff"
    fixed.write_text(broken.read_text().replace("C#5:12","?C#5").replace("G4+Bb4","G4").replace("Bb1","Bb2"))
    run("check", fixed)
    run("render", fixed, root / "take.wav")
    with wave.open(str(root / "take.wav")) as audio:
        assert audio.getnframes() == 12*60*16000//108
        assert any(audio.readframes(500))
    mix = root / "duet.mix"
    mix.write_text("source duet rehearsed.staff\ntrack duo 80 50\nplay duo duet 0\n")
    assert "duo,duet,0,160000" in run("timeline", mix)


with tempfile.TemporaryDirectory() as folder:
    root = Path(folder)
    inspect_score(root)
    reject_and_repair(root)
print("Staff diagnostics, repaired rendering, pitch permissions and note maps matched")
