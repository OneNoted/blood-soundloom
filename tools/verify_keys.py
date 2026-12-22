import csv
import itertools
from pathlib import Path
import subprocess
import tempfile


def run(*args, expected=0):
    p = subprocess.run(["transfusion","run","--",*args],capture_output=True,text=True)
    assert p.returncode == expected, p
    return p.stderr


def table(path):
    with path.open() as fp:
        return list(csv.DictReader(fp))


def exhaustive(root):
    score = root/"fitting.staff"
    score.write_text(
        "tempo 110\nkey C major\nmeter 4/4\n"
        "rule spacing Air Mid 5 26\nrule spacing Mid Low 0 32\n"
        "part Air mono C4 G5 sine 20\n| E5:48 G5:48\n"
        "part Mid mono F3 D5 sine 20\n| E4:48 A4:48\n"
        "part Low mono G2 G3 sine 20\n| C3:48 D3:48\n"
    )
    ranges = [(60,79),(53,74),(43,55)]
    pitches = [(76,79),(64,69),(48,50)]
    for policy in ("fit","together","up","down"):
        path = root/(policy+".csv")
        run("keys",score,path,policy)
        rows = table(path)
        assert len(rows)==36
        for distance in range(12):
            group = rows[3*distance:3*distance+3]
            choices = [distance,distance-12] if distance else [0]
            options = []
            for steps in itertools.product(choices,repeat=3):
                if policy!="fit" and len(set(steps))!=1:
                    continue
                if policy=="up" and steps[0]<0 or policy=="down" and steps[0]>0:
                    continue
                shifted = [[n+s for n in line] for line,s in zip(pitches,steps)]
                if any(min(line)<a or max(line)>b for line,(a,b) in zip(shifted,ranges)):
                    continue
                if any(not (5<=a-m<=26 and 0<=m-b<=32) for a,m,b in zip(*shifted)):
                    continue
                options.append(steps)
            if options:
                preferred = distance if distance<=6 else distance-12
                wanted = min(options,key=lambda o:sum(s!=preferred for s in o))
                assert tuple(int(r["shift"]) for r in group)==wanted
            else:
                assert all(row["reason"] and not row["shift"] for row in group)
    blocked = root/"blocked.staff"
    reason = run("rekey",score,blocked,"D","together",expected=2)
    assert "Low" in reason and not blocked.exists(), reason


def preserve(root, name, key, policy):
    source = Path("examples/staff")/(name+".staff")
    report = root/(name+".csv")
    changed = root/(name+".staff")
    before = root/(name+"-before.csv")
    after = root/(name+"-after.csv")
    run("keys",source,report,policy)
    rows = [r for r in table(report) if r["target"]==key]
    assert rows and not rows[0]["reason"], rows
    run("rekey",source,changed,key,policy)
    run("events",source,before)
    run("events",changed,after)
    original, shifted = table(before), table(after)
    for a,b in zip(original,shifted,strict=True):
        delta = int(rows[int(a["track"])-1]["shift"])
        assert int(b.pop("key"))-int(a.pop("key"))==delta
        assert a==b
    return changed


with tempfile.TemporaryDirectory() as folder:
    root = Path(folder)
    exhaustive(root)
    preserve(root,"glass-house","Bb","together")
    preserve(root,"blue-hour","A","fit")
    preserve(root,"late-light","B","fit")
    arrangement = preserve(root,"high-wire","D","fit")
    assert "chords D/F#" in arrangement.read_text()
    constrained = root/"limited.csv"
    run("keys","examples/staff/sunroom.staff",constrained,"fit")
    assert {r["target"] for r in table(constrained) if not r["reason"]}=={"F"}
    print("All 12 keys and four policies matched exhaustive octave assignment, score events preserved")
