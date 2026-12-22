import csv
import subprocess
import tempfile
from collections import Counter
from pathlib import Path


def run(*args, expected=0):
    p = subprocess.run(["transfusion", "run", "--", *map(str, args)], capture_output=True, text=True)
    assert p.returncode == expected, p
    return p.stderr if expected else p.stdout


def csv_rows(path):
    return list(csv.DictReader(path.read_text().splitlines()))


def audit(root):
    staff = Path("examples/staff/glass-house.staff")
    events = root / "events.csv"
    motion = root / "motion.csv"
    run("events", staff, events)
    run("motion", staff, "Reed", "Bow", motion)
    notes = csv_rows(events)
    upper = [r for r in notes if r["track"] == "1"]
    lower = [r for r in notes if r["track"] == "2"]
    windows = []
    for a in upper:
        for b in lower:
            start = max(int(a["start_tick"]), int(b["start_tick"]))
            end = min(int(a["end_tick"]), int(b["end_tick"]))
            if start < end:
                windows.append((start, end, int(a["key"]), int(b["key"])))
    pairs = csv_rows(motion)
    assert len(windows) == len(pairs) == 59
    for i, (start, end, a, b) in enumerate(windows):
        row = pairs[i]
        assert int(row["start"]) == start and int(row["end"]) == end
        assert int(row["semitones"]) == a-b and 5 <= a-b <= 24
        assert ((a-b) % 12 in {0,3,4,7,8,9}) == (row["figure"] == "consonant")
        if not i:
            assert row["motion"] == "entry"
            continue
        _, stop, prev_a, prev_b = windows[i-1]
        assert stop == start
        x, y = a-prev_a, b-prev_b
        assert max(abs(x),abs(y)) <= 7
        if x*y < 0:
            assert row["motion"] == "contrary"
        if x*y > 0:
            assert row["motion"] == ("parallel" if x == y else "similar")
            assert (a-b) % 12 not in {0,7} or (prev_a-prev_b) % 12 != (a-b) % 12
        if row["figure"] == "suspension":
            assert start % 24 == 0 and prev_a == a and a-windows[i+1][2] in {1,2}
        if row["figure"] in {"neighbor","passing"}:
            assert start % 24 and (end-1)//24 == start//24
    assert Counter(row["figure"] for row in pairs) == {
        "consonant": 48, "passing": 6, "neighbor": 2, "suspension": 3,
    }
    assert [(a % 12,b % 12) for _,end,a,b in windows if end % 384 == 0] == [(11,7),(4,0),(0,0)]


with tempfile.TemporaryDirectory() as folder:
    root = Path(folder)
    audit(root)
    broken = Path("examples/staff/open-fifths.staff")
    issue = run("check", broken, expected=2)
    assert "parallel fifth" in issue and "resolve B4 to C5" in issue and "authentic" in issue
    corrected = root / "contrary.staff"
    corrected.write_text(broken.read_text().replace("G4 A4 B4 A4","G4 F4 B4 C5"))
    run("check", corrected)
print("Voice motion, prepared dissonances and three cadences matched independent intervals")
