import struct
import subprocess
import tempfile
import wave
from pathlib import Path


def run(*args, expected=0):
    p = subprocess.run(["transfusion", "run", "--", *map(str, args)], capture_output=True)
    assert p.returncode == expected, p
    return p.stdout.decode()


def samples(path):
    with wave.open(str(path), "rb") as f:
        assert f.getparams()[:3] == (2, 2, 24000)
        return list(struct.iter_unpack("<hh", f.readframes(f.getnframes())))


def studio_mix(root):
    audio = root / "bed.wav"
    with wave.open(str(audio), "wb") as f:
        f.setparams((1, 2, 24000, 0, "NONE", ""))
        f.writeframes(struct.pack("<h", 8000) * 10000)
    song = root / "line.loom"
    song.write_text("tempo 120\ntriangle 20@50 A4:6 -:6 D4:6 -:6\n")
    grid = root / "lead.slp"
    run("grid", song, grid)
    project = root / "take.mix"
    project.write_text(
        "clock 120 4\nlength 24000\nsource bed bed.wav\nsource lead lead.slp\n"
        "track carpet 100 50\ntrack hook 60 70\n"
        "play carpet bed 0 repeat 2 8000\nride carpet 0=100,0 16000=50,100\n"
        "play hook lead 250 trim 100 22000 fade 120 600\n"
        "mark First 0\nmark Middle 1b\nmark Last 19000\n"
    )
    frozen = root / "take.slx"
    run("freeze", project, frozen)
    packet = frozen.read_bytes()
    tag, words, names, count = struct.unpack_from("<4sIII", packet)
    assert tag == b"SLX\x01" and count == 10000 + 48000, (tag, count)
    pcm = packet[16 + words * 8 + names:]
    assert len(pcm) == count * 4 and pcm[:40000] == struct.pack("<hh", 8000, 8000) * 10000
    assert max(struct.unpack("<96000h", pcm[40000:])) > 500
    expanded = root / "plain.mix"
    run("flatten", project, expanded)
    assert run("timeline", project) == run("timeline", expanded)
    assert "repeat" not in expanded.read_text()
    out = root / "mix.wav"
    assert "clipped 0 samples" in run("bounce", project, out)
    full = samples(out)
    assert len(full) == 24000 and full[0] == (8000, 0)
    stems = []
    for name in ("carpet", "hook"):
        stem = root / f"{name}.wav"
        run("bounce", project, stem, "track", name)
        stems.append(samples(stem))
    for i, frame in enumerate(full):
        assert tuple(a + b for a, b in zip(stems[0][i], stems[1][i])) == frame
    for at, expected in [(0, (8000, 0)), (4000, (7000, 3500)), (8000, (12000, 12000)),
                         (12000, (2500, 5000)), (16000, (0, 4000)), (18000, (0, 0))]:
        assert stems[0][at] == expected, (at, stems[0][at], expected)
    excerpt = root / "excerpt.wav"
    run("bounce", project, excerpt, "range", 8171, 19000)
    assert samples(excerpt) == full[8171:19000]
    markers = run("info", excerpt)
    assert "cue 3829 Middle" in markers and markers.count("cue ") == 1
    run("bounce", project, root / "invalid.wav", "track", "missing", expected=2)
    assert not (root / "invalid.wav").exists()


def overload(root):
    project = root / "overload.mix"
    project.write_text(
        "source bed bed.wav\ntrack layer 200 50\nplay layer bed 0 gain 200 repeat 2 100\n"
    )
    out = root / "loud.wav"
    report = run("bounce", project, out)
    assert "clipped 19800 samples" in report, report
    values = samples(out)
    assert values[0] == (32000,32000) and values[100] == (32767,32767)


with tempfile.TemporaryDirectory() as temp:
    root = Path(temp)
    studio_mix(root)
    overload(root)
print("Multitrack automation, stems, exact seeks, markers and overload checks passed")
