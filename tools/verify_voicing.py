import csv
import itertools
import re
import subprocess
import tempfile
from pathlib import Path


def run(*args, expected=0):
    p = subprocess.run(["transfusion", "run", "--", *map(str, args)], capture_output=True, text=True)
    assert p.returncode == expected, p
    return p.stderr if expected else p.stdout


ranges = [(43,55),(48,62),(55,69),(60,74)]
chords = [(0,{0,4,7}), (11,{2,5,7,11}), (0,{0,4,7})]


def placements(bass, tones):
    registers = [[n for n in range(low,high+1) if n % 12 in tones] for low,high in ranges]
    for v in itertools.product(*registers):
        if v[0] % 12 != bass or {x % 12 for x in v} != tones:
            continue
        if all(0 < b-a <= gap for a,b,gap in zip(v,v[1:],(19,12,12))):
            yield v


def price(sequence):
    register = sum(abs(2*p-lo-hi) for chord in sequence for p,(lo,hi) in zip(chord,ranges))
    motion = sum((x-y)**2 for a,b in zip(sequence,sequence[1:]) for x,y in zip(a,b))
    return register + 4*motion


def exhaustive(root):
    template = root / "short.choir"
    template.write_text(
        "tempo 110\nkey C major\nmeter 3/4\nharmony hold A B C D\n"
        "chords C:24 G7/B:24 C\n"
        "part A mono G2 G3 sine 20\n| *\npart B mono C3 D4 sine 20\n| *\n"
        "part C mono G3 A4 sine 20\n| *\npart D mono C4 D5 sine 20\n| *\n"
    )
    out = root / "short.staff"
    result = run("voice", template, out)
    csv_path = root / "events.csv"
    run("events",out,csv_path)
    notes = list(csv.DictReader(csv_path.read_text().splitlines()))
    actual = tuple(tuple(int(r["key"]) for r in notes if int(r["start_tick"]) == tick) for tick in (0,24,48))
    options = [list(placements(bass,tones)) for bass,tones in chords]
    assert all(v in choices for v,choices in zip(actual,options))
    minimum = min(price(p) for p in itertools.product(*options))
    assert price(actual) == minimum == int(re.search(r"cost (\d+)",result)[1])
    template.write_text(template.read_text().replace("G7/B","G9/B"))
    issue = run("voice",template,root / "bad.staff",expected=2)
    assert "no placement" in issue and not (root / "bad.staff").exists()


def choir(root):
    fixture = Path("examples/staff/cloister.choir")
    a,b = root / "a.staff",root / "b.staff"
    run("voice",fixture,a)
    run("voice",fixture,b)
    assert a.read_bytes() == b.read_bytes()
    text = a.read_text()
    assert "Bb2:72" in text and "?C#5:24" in text and "| *" not in text
    assert text.split("part Bells")[1] == fixture.read_text().split("part Bells")[1]
    run("check",a)
    run("motion",a,"Soprano","Bass",root / "outer.csv")
    windows = list(csv.DictReader((root / "outer.csv").read_text().splitlines()))
    assert len(windows) == 14
    assert windows[-1]["upper"] == "D5" and windows[-1]["interval"] == "octave"


with tempfile.TemporaryDirectory() as folder:
    root = Path(folder)
    exhaustive(root)
    choir(root)
print("Four-part search matched exhaustive minimum and checked the full choir score")
