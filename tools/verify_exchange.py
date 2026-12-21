import struct
import subprocess
import tempfile
from pathlib import Path


def run(*args, expected=0):
    p = subprocess.run(["transfusion", "run", "--", *args], capture_output=True)
    assert p.returncode == expected, p
    return p.stdout


def midi(*tracks):
    header = struct.pack(">4sIHHH", b"MThd", 6, int(len(tracks) > 1), len(tracks), 480)
    return header + b"".join(struct.pack(">4sI", b"MTrk", len(t)) + t for t in tracks)


def roundtrip(root):
    source = Path("examples/low-tide.slt")
    project = root / "tide.slp"
    text = root / "tide.slt"
    run("pack", source, project)
    run("unpack", project, text)
    assert source.read_bytes() == text.read_bytes()

    melody = bytes.fromhex("00 c2 10 00 b2 0a 7f 00 92 3c 7f 00 40 40 3c 3c 00 3c 40 00 00 ff 2f 00")
    pulse = bytes.fromhex("00 99 24 7f 78 89 24 00 00 ff 2f 00")
    conductor = bytes.fromhex("00 ff 51 03 09 27 c0 00 ff 2f 00")
    for n, data in enumerate([midi(melody), midi(conductor, melody, pulse)]):
        mid = root / f"song{n}.mid"
        project = mid.with_suffix(".slp")
        mid.write_bytes(data)
        run("import", mid, project)
        restored = mid.with_suffix(".slt")
        run("unpack", project, restored)
        lines = restored.read_text().splitlines()
        assert lines[0].split()[1] == ("120", "100")[n]
        assert lines[2].startswith("1 8 35 100 C4 ")
        assert lines[10].startswith("A1 C4!100:50 ")
        assert lines[11].startswith("A2 E4!50 ")
        if n:
            assert lines[12].startswith("A3 C2!100 ")

    for damaged in [midi(melody)[:-1], midi(pulse + pulse), midi(bytes.fromhex("00 90 81 01 00 ff 2f 00"))]:
        path = root / "bad.mid"
        path.write_bytes(damaged)
        run("import", path, root / "bad.slp", expected=2)
        assert not (root / "bad.slp").exists()


with tempfile.TemporaryDirectory() as directory:
    roundtrip(Path(directory))
print("Tracker round trip and independent MIDI fixtures passed")
