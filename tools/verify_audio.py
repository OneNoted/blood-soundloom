import wave
import math
import struct
import subprocess
import tempfile
from pathlib import Path


def run(*args, expected=0):
    p = subprocess.run(["transfusion", "run", "--", *map(str, args)], capture_output=True)
    assert p.returncode == expected, p
    return p.stdout.decode()


def chunk(name, body):
    return struct.pack("<4sI", name, len(body)) + body + bytes(len(body) % 2)


def wave_file(*parts):
    return chunk(b"RIFF", b"WAVE" + b"".join(parts))


def fmt(bits=16, channels=1, rate=48000, tag=1):
    stride = bits // 8 * channels
    return chunk(b"fmt ", struct.pack("<HHIIHH", tag, channels, rate, stride * rate, stride, bits))


def containers(folder):
    file = folder / "test.wav"
    for width in (8, 16, 24, 32):
        for channels in (1, 2):
            audio = chunk(b"data", bytes(241 * channels * width // 8))
            file.write_bytes(wave_file(chunk(b"JUNK", b"abc"), audio, fmt(width, channels)))
            result = run("info", file)
            assert result.startswith(f"{channels} ch, 48000 Hz, {width}-bit PCM")
            assert "241 frames, 5 ms, PCM at byte 32" in result
    for bad in [
        wave_file(fmt(), audio, audio),
        wave_file(audio, fmt(), fmt()),
        wave_file(fmt(tag=3), audio),
        wave_file(fmt(), chunk(b"data", b"abc")),
        wave_file(fmt(), audio)[:-1],
        wave_file(fmt(), b"JUNK\xff\xff\xff\xff"),
        wave_file(fmt()),
    ]:
        file.write_bytes(bad)
        run("info", file, expected=2)


def markers(folder):
    file = folder / "markers.wav"
    points = struct.pack("<III4sIII", 1, 23, 0, b"data", 0, 0, 6)
    labels = b"adtl" + chunk(b"labl", struct.pack("<I", 23) + b"Hook\0")
    loop = struct.pack("<15I", 0,0,0,60,0,0,0,1,0,23,0,6,23,0,3)
    file.write_bytes(wave_file(fmt(), chunk(b"LIST", labels), chunk(b"data", bytes(64)),
                               chunk(b"cue ", points), chunk(b"smpl", loop)))
    text = run("info", file)
    assert "cue 6 Hook" in text and "loop 6..24 type 0 plays 3" in text


    out = folder / "moved.wav"
    run("edit", file, out, "trim", 3, 26, "reverse", "pad", 1, 0,
        "cue", 0, "Start", "loop", 3, 15, 0)
    text = run("info", out)
    assert "cue 20 Hook" in text and "cue 0 Start" in text, text
    assert "loop 3..21 type 2 plays 3" in text and "loop 3..15 type 0 plays 0" in text
    run("edit", file, out, "reverse", expected=1)
    run("edit", file, folder / "bad.wav", "cue", 32, "End", expected=2)
    assert not (folder / "bad.wav").exists()
    hit = folder / "hit.wav"
    run("edit", out, hit, "clear", "root", "A4")
    desc = run("info", hit)
    assert "root MIDI 69" in desc and "cue" not in desc and "loop" not in desc
    assert struct.unpack_from("<I", hit.read_bytes(), 56)[0] == 69


def cuts(folder):
    for bits, channels in [(24, 2), (8, 1), (32, 1), (16, 2)]:
        stride = bits // 8 * channels
        audio = [n.to_bytes(stride, "little") if stride > 1 else bytes([n % 256]) for n in range(16500)]
        source = folder / f"{bits}.wav"
        out = folder / f"{bits}-reverse.wav"
        source.write_bytes(wave_file(fmt(bits, channels), chunk(b"data", b"".join(audio))))
        run("edit", source, out, "trim", "1ms", 16499, "reverse", "pad", 3, 1)
        zero = bytes([128]) if bits == 8 else bytes(stride)
        result = zero * 3 + b"".join(reversed(audio[48:16499])) + zero
        assert out.read_bytes() == wave_file(fmt(bits, channels), chunk(b"data", result))


def levels(folder):
    path = folder / "signal.wav"
    values = [round(16384 * math.sin(math.tau * 1500 * i / 48000)) for i in range(9600)]
    samples = b"".join(struct.pack("<hh", x, -x // 2 + 4096) for x in values)
    path.write_bytes(wave_file(fmt(16, 2), chunk(b"data", bytes(64) + samples)))
    text = run("analyze", path, 16, 9616)
    rms = math.sqrt(sum(x * x for x in values) / len(values)) / 32768
    assert f"peak -6.02 dBFS at 24, RMS {20 * math.log10(rms):.2f} dBFS" in text, text
    assert "crest 3.01 dB" in text and "DC 12.50%" in text and "correlation -1.00" in text
    run("analyze", path, 1, 20000, expected=2)
    raw = bytes([128]) * 8190 + bytes([255]) * 7
    path.write_bytes(wave_file(fmt(8), chunk(b"data", raw)))
    assert "rails 7, longest 7" in run("analyze", path)


def split(folder):
    path = folder / "drum.wav"
    samples = bytes([128]) * 8188 + bytes([255]) * 3 + bytes([128]) * 16 + bytes([4]) * 2
    path.write_bytes(wave_file(fmt(8, rate=8000), chunk(b"data", samples)))
    csv = run("takes", path, "quiet", 48, "2ms", 2)
    assert csv.splitlines() == ["take,start,end,frames", "1,8186,8193,7", "2,8205,8209,4"], csv
    guard = folder / "cut0002.wav"
    guard.write_bytes(b"keep")
    run("takes", path, "quiet", 48, "2ms", 2, folder / "cut", expected=2)
    assert not (folder / "cut0001.wav").exists() and guard.read_bytes() == b"keep"
    assert run("takes", path, "quiet", 48, "2ms", 2, folder / "bank") == csv
    for i, sample in enumerate([samples[8186:8193], samples[8205:]], 1):
        assert (folder / f"bank{i:04}.wav").read_bytes() == wave_file(fmt(8, rate=8000), chunk(b"data", sample))
    markers = folder / "moved.wav"
    assert run("takes", markers, "cues").splitlines()[1:] == ["1,0,20,20","2,20,24,4"]
    run("takes", markers, "loops", folder / "loops")
    assert "loop 0..18 type 2" in run("info", folder / "loops0001.wav")


def tones(folder):
    path = folder / "test-tone.wav"
    rate = 44100
    tone = 442.0
    signal = [round(2 ** 22 * math.sin(math.tau * tone * n / rate)) for n in range(rate // 5)]
    samples = b"".join(x.to_bytes(3, "little", signed=True) + (-x).to_bytes(3, "little", signed=True) for x in signal)
    path.write_bytes(wave_file(fmt(24, 2, rate), chunk(b"data", samples)))
    harmonics = run("spectrum", path, "50ms", "100ms", "side").splitlines()
    hz, level, tuning = harmonics[1].split(",")
    assert abs(float(hz) - tone) < 0.05 and abs(float(level) + 6.02) < 0.02, harmonics
    assert tuning.startswith("A4 ")
    assert run("tune", path).strip() == "unpitched"
    result = run("tune", path, "10ms", "120ms", "right", 442)
    assert "A4" in result and abs(float(result.split()[0]) - tone) < 0.02, result
    assert abs(float(result.split()[3])) < 0.05, result
    run("spectrum", path, "100ms", "101ms", expected=2)


def conversion(folder):
    path = folder / "rates.wav"
    dest = folder / "converted.wav"
    rate = 48000
    count = 11003
    def tone(n, hz, sr):
        return round(20000 * math.sin(math.tau * n * hz / sr))
    samples = b"".join(struct.pack("<hh", tone(i, 440, rate), tone(i, 15500, rate)) for i in range(count))
    path.write_bytes(wave_file(fmt(16, 2, rate), chunk(b"data", samples)))
    run("resample", path, 22050, dest)
    with wave.open(str(dest), "rb") as f:
        n = f.getnframes()
        assert n == round(count * 22050 / rate) and f.getframerate() == 22050
        out = list(struct.iter_unpack("<hh", f.readframes(n)))
    err = max(abs(out[i][0] - tone(i, 440, 22050)) for i in range(32, n - 32))
    alias = max(abs(y) for x, y in out[32:-32])
    assert err <= 3 and alias <= 3, (err, alias)
    path = folder / "moved.wav"
    dest = folder / "slow.wav"
    run("resample", path, 96000, dest)
    text = run("info", dest)
    assert "cue 40 Hook" in text and "loop 6..42 type 2" in text and "48 frames" in text


def arranger(folder):
    path = folder / "mix.set"
    dest = folder / "mix.wav"
    intro, outro = folder / "intro.wav", folder / "outro.wav"
    intro.write_bytes(wave_file(fmt(8, 1, 12000), chunk(b"data", bytes([192]) * 1200)))
    outro.write_bytes(wave_file(fmt(16, 2, 48000), chunk(b"data", struct.pack("<hh", -5000, 1000) * 4800)))
    path.write_text("Intro 50 2 0 intro.wav\nOutro 90 1 -50 outro.wav\n")
    assert run("setlist", path).splitlines()[1:] == ["0,0,Intro", "2400,100,Intro.2", "3600,150,Outro", "6000,250,"]
    run("concert", path, dest)
    with wave.open(str(dest), "rb") as f:
        assert f.getnframes() == 6000 and f.getframerate() == 24000
        out = list(struct.iter_unpack("<hh", f.readframes(6000)))
    for i, frame in enumerate(out):
        t = min(1.0, max(0.0, (i - 3600) / 1199))
        expected = [8192 * (1 - t) + v * t for v in (-4500, 900)]
        assert all(abs(a - b) < 1.01 for a, b in zip(expected, frame)), (i, frame, expected)


def selection(folder):
    path = folder / "slices.set"
    dest = folder / "slices.wav"
    src = folder / "numbered.wav"
    raw = struct.pack("<240h", *range(240))
    src.write_bytes(wave_file(fmt(16, 1, 24000), chunk(b"data", raw)))
    run("edit", src, folder / "points.wav", "cue", 42, "Break", "cue", 98, "End", "loop", 197, 200, 0)
    path.write_text("A 100 1 0 @cue:Break points.wav\nB 100 3 0 @loop:1 points.wav\nC 100 1 0 @1ms..2ms points.wav\n")
    run("concert", path, dest)
    with wave.open(str(dest), "rb") as f:
        samples = list(struct.iter_unpack("<hh", f.readframes(f.getnframes())))
    expected = list(range(42, 98)) + list(range(197, 200)) * 3 + list(range(24, 48))
    assert samples == [(x, x) for x in expected]


def bank_playback(folder):
    path = folder / "keyboard.loom"
    path.write_text("tempo 120\nsine 100@50 C4:6 C5:6\n")
    grid, project = folder / "keyboard.slp", folder / "keyboard.slb"
    sample, marked = folder / "key.wav", folder / "held.wav"
    pcm = struct.pack("<8h", 0, 1000, -1000, 3000, -3000, 500, -500, 0)
    sample.write_bytes(wave_file(fmt(16, 1, 24000), chunk(b"data", pcm)))
    run("grid", path, grid)
    run("edit", sample, marked, "root", "C4", "loop", 1, 5, 0)
    run("bind", grid, 1, "auto", marked, project)
    assert project.read_bytes()[:4192] == grid.read_bytes()
    assert project.read_bytes()[4192:4200] == b"SLK\x01\x3c\x01\0\0"
    out = folder / "keyboard.wav"
    run("mix", project, out)
    with wave.open(str(out), "rb") as f:
        frames = list(struct.iter_unpack("<hh", f.readframes(7000)))
    loop = [1000, -1000, 3000, -3000]
    for i in range(100, 2900):
        for start, speed in [(0, 1), (3000, 2)]:
            v = loop[(i * speed - 1) % 4]
            assert frames[start + i] == (v, v), (i, start, frames[start + i])
    assert not any(x or y for x, y in frames[6000:])
    original = folder / "recovered.slp"
    run("unbind", project, 1, original)
    assert original.read_bytes() == grid.read_bytes()
    assert run("bank", project).splitlines()[1] == "1,C4,8,loop,forward,0,8,1,5"
    extracted = folder / "copied.wav"
    run("extract", project, 1, extracted)
    assert extracted.read_bytes() == marked.read_bytes()
    stripped = folder / "stripped.slp"
    run("strip", project, stripped)
    assert stripped.read_bytes() == grid.read_bytes()
    duplicate = folder / "twin.slb"
    run("regrid", project, stripped, duplicate)
    assert duplicate.read_bytes() == project.read_bytes()


def mastering(folder):
    path, recipe = folder / "noise.wav", folder / "master.fx"
    raw, remaster = folder / "16.wav", folder / "dither.wav"
    values = [round(12000 * math.sin(math.tau * 500 * i / 16000) + 6000 * math.sin(math.tau * 2500 * i / 16000)) for i in range(9600)]
    path.write_bytes(wave_file(fmt(16, 1, 16000), chunk(b"data", struct.pack("<9600h", *values))))
    recipe.write_text("notch 2500 2\ngain +6\nnormalize peak -1\noutput 16\n")
    report = run("audit", path, recipe)
    assert run("process", path, recipe, raw) == report
    with wave.open(str(raw), "rb") as f:
        out = struct.unpack("<9600h", f.readframes(9600))
    assert max(map(abs, out)) == round(32768 * 10 ** (-1 / 20))
    rms = math.sqrt(sum(x * x for x in out) / len(out)) / 32768
    assert f"peak -1.00 dBFS, RMS {20 * math.log10(rms):.2f} dBFS, saturated 0/9600" in report
    def magnitude(hz):
        return 2 * abs(sum(x * math.sin(math.tau * hz * i / 16000) for i, x in enumerate(out[1600:]))) / 8000
    assert magnitude(2500) < 1 and magnitude(500) > 20000
    recipe.write_text("compress -18 3 2ms 20ms\nfade 20ms 30ms smooth\nnormalize rms -20 -1\noutput 8 dither 147\n")
    text = run("process", path, recipe, remaster)
    assert "maximum reduction" in text and "RMS -20.0" in text, text
    duplicate = folder / "dither-again.wav"
    assert run("process", path, recipe, duplicate) == text
    assert remaster.read_bytes() == duplicate.read_bytes()
    with wave.open(str(remaster), "rb") as f:
        assert f.getsampwidth() == 1 and f.getnframes() == 9600
    recipe.write_text("gain 0\n")
    moved = folder / "moved.wav"
    exact = folder / "identity.wav"
    run("process", moved, recipe, exact)
    assert moved.read_bytes() == exact.read_bytes()
    recipe.write_text("gain 100\n")
    run("process", path, recipe, folder / "invalid.wav", expected=2)
    assert not (folder / "invalid.wav").exists()


def albums(folder):
    recipe = folder / "album.fx"
    recipe.write_text("normalize rms -12 -1\n")
    a, b = folder / "first.wav", folder / "last.wav"
    a.write_bytes(wave_file(fmt(16, 1, 8000), chunk(b"data", struct.pack("<h", 16384) * 80)))
    b.write_bytes(wave_file(fmt(16, 2, 48000), chunk(b"data", struct.pack("<hh", 8192,-8192) * 960)))
    expected = 32768 * 10 ** (-12 / 20)
    gain = expected / math.sqrt((16384 ** 2 + 2 * 8192 ** 2) / 3)
    for mode in ("batch", "album"):
        left = folder / f"{mode}-left.wav"
        right = folder / f"{mode}-right.wav"
        run(mode, recipe, a, left, b, right)
        with wave.open(str(left), "rb") as f:
            assert struct.unpack("<h", f.readframes(1))[0] == round(expected if mode == "batch" else gain * 16384)
        with wave.open(str(right), "rb") as f:
            v = round(expected if mode == "batch" else gain * 8192)
            assert struct.unpack("<hh", f.readframes(1)) == (v,-v)
    pending = folder / "unwritten.wav"
    run("batch", recipe, a, pending, b, b, expected=2)
    assert not pending.exists()
    recipe.write_text("width 75\n")
    run("album", recipe, b, pending, a, folder / "bad-width.wav", expected=2)
    assert not pending.exists()


with tempfile.TemporaryDirectory() as temp:
    root = Path(temp)
    containers(root)
    markers(root)
    cuts(root)
    levels(root)
    split(root)
    tones(root)
print("PCM containers, edits, splits, levels, spectrum and mastering passed")
