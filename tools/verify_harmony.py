import csv
import struct
import subprocess
import tempfile
from pathlib import Path


def run(*args, expected=0):
    p = subprocess.run(["transfusion", "run", "--", *map(str, args)], capture_output=True, text=True)
    assert p.returncode == expected, p
    return p.stderr if expected else p.stdout


def midi_tracks(file):
    assert struct.unpack(">4sIHHH",file.read(14)) == (b"MThd",6,1,5,24)
    for _ in range(5):
        tag, size = struct.unpack(">4sI",file.read(8))
        data = file.read(size)
        assert tag == b"MTrk" and len(data) == size
        yield data
    assert not file.read()


def conductor(data):
    pos = 0
    tick = 0
    while pos < len(data):
        delta = 0
        while True:
            byte = data[pos]
            pos += 1
            delta = delta*128 + (byte & 127)
            if byte < 128:
                break
        tick += delta
        marker, kind, size = data[pos:pos+3]
        assert marker == 255 and size < 128
        yield tick, kind, data[pos+3:pos+3+size]
        pos += 3+size


def check_midi(path, rows):
    with path.open("rb") as file:
        meta, *tracks = midi_tracks(file)
    for data, name in zip(tracks, [b"Bass",b"Keys",b"Horn",b"Glass"]):
        assert data[:3] == b"\x00\xff\x03" and data[3] == len(name)
        assert data[4:4+len(name)] == name
    events = list(conductor(meta))
    assert events[0] == (0,88,bytes([4,2,24,8]))
    assert events[-1] == (1536,47,b"")
    assert [(t,int.from_bytes(value,"big")) for t,k,value in events if k == 81] == [
        (0,535714),(768,517241),(1344,576923),
    ]
    assert [(t,name.decode()) for t,k,name in events if k == 6] == [
        (int(row["start"]),row["chord"]) for row in rows
    ]


def check_voicing(rows,notes):
    tones = "C C# D D# E F F# G G# A A# B".split()
    assert len(rows) == 21
    for row in rows:
        at = int(row["start"])
        end = int(row["end"])
        keys = sorted(int(n["key"]) for n in notes if n["track"] in {"1","2"}
                      and int(n["start_tick"]) <= at < int(n["end_tick"]))
        assert tones[keys[0] % 12] == row["bass"]
        assert {tones[key % 12] for key in keys} == set(row["tones"].split())
        start_frame = int(row["start_frame"])
        assert any(int(n["start_frame"]) == start_frame for n in notes)
        assert any(int(n["end_tick"]) == end and n["end_frame"] == row["end_frame"] for n in notes)
    assert rows[-1]["end"] == "1536"


with tempfile.TemporaryDirectory() as folder:
    root = Path(folder)
    staff = Path("examples/staff/sunroom.staff")
    run("chart",staff,root / "chart.csv")
    run("midi",staff,root / "music.mid")
    run("events",staff,root / "notes.csv")
    rows = list(csv.DictReader((root / "chart.csv").read_text().splitlines()))
    notes = list(csv.DictReader((root / "notes.csv").read_text().splitlines()))
    check_voicing(rows,notes)
    check_midi(root / "music.mid",rows)
    broken = root / "no-third.staff"
    broken.write_text(staff.read_text().replace("| A3+C4+E4:96","| C4+E4:96",1))
    assert "add A" in run("chart",broken,root / "bad.csv",expected=2)
    assert not (root / "bad.csv").exists()
print("Harmony chart, independent pitch sets, timed MIDI markers and part names matched")
