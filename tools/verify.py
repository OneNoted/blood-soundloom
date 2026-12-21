import cmath
import math
import csv
from fractions import Fraction
import struct
import subprocess
import tempfile
import wave
from pathlib import Path


def run(*args, expected=0):
    result = subprocess.run(["transfusion", "run", "--", *map(str, args)], capture_output=True)
    assert result.returncode == expected, result
    return result.stdout


def audio(path, channels=1, rate=16000):
    with wave.open(str(path)) as stream:
        assert stream.getparams()[:3] == (channels, 2, rate)
        n = stream.getnframes()
        return struct.unpack(f"<{n * channels}h", stream.readframes(n))


with tempfile.TemporaryDirectory() as directory:
    score = Path(directory) / "tuning.loom"
    wav = score.with_suffix(".wav")
    midi = score.with_suffix(".mid")
    score.write_text("tempo 120\nsquare 50 - A4:48 -\n")
    run("render", score, wav)
    pcm = audio(wav)
    assert len(pcm) == 32000
    assert not any(pcm[:8000]) and not any(pcm[24000:])
    assert max(pcm) == 16383 and min(pcm) == -16384
    assert sum(a <= 0 < b for a, b in zip(pcm, pcm[1:])) == 440
    run("render", score, wav, expected=2)
    assert audio(wav) == pcm
    run("midi", score, midi)
    assert midi.read_bytes() == bytes.fromhex(
        "4d546864 00000006 0001 0002 0018"
        "4d54726b 0000000b 00ff510307a120 60ff2f00"
        "4d54726b 0000000c 1890453f 30804500 18ff2f00"
    )
    score.write_text("tempo 137\nrate 44100\ntriangle 20 G4\n")
    cd = score.with_name("cd.wav")
    run("render", score, cd)
    with wave.open(str(cd)) as stream:
        assert stream.getframerate() == 44100
        assert stream.getnframes() == 44100 * 60 // 137
    score.write_text("tempo 120\nsquare 50@0 A4\nsquare 20@100 A4\n")
    stereo = score.with_name("stereo.wav")
    run("render", score, stereo)
    with wave.open(str(stereo)) as stream:
        assert stream.getparams()[:4] == (2, 2, 16000, 8000)
        frames = struct.unpack("<16000h", stream.readframes(8000))
        assert max(frames[::2]) == 16383 and max(frames[1::2]) == 6553
    for example in sorted(Path("examples").glob("*.loom")):
        path = Path(directory) / example.with_suffix(".wav").name
        run("render", example, path)
        channels = 2 if example.stem in ("afterglow", "estuary", "icehouse", "jetty") else 1
        data = audio(path, channels, 24000 if example.stem == "jetty" else 16000)
        assert 0 < max(data) < 32767 and -32768 < min(data) < 0
        print(example.name, len(data) // channels, "frames", max(map(abs, data)), "peak")
    events = score.with_suffix(".csv")
    run("events", "examples/estuary.loom", events)
    with events.open() as stream:
        notes = list(csv.DictReader(stream))
    assert {row["track"] for row in notes} == {"1", "2", "3", "4"}
    for row in notes:
        for edge in ("start", "end"):
            tick = int(row[edge + "_tick"])
            duration = Fraction(min(192, tick), 132) + Fraction(max(0, tick - 192), 112)
            assert int(row[edge + "_frame"]) == int(duration * 16000 * 60 / 24)
    chime = audio(Path(directory) / "chime.wav")
    excerpt = Path(directory) / "excerpt.wav"
    run("slice", "examples/chime.loom", 6, 36, excerpt)
    assert audio(excerpt) == chime[6 * 40000 // 144:36 * 40000 // 144]
    stems = []
    for track in (1, 2):
        stem = Path(directory) / f"stem-{track}.wav"
        run("stem", "examples/chime.loom", track, stem)
        stems.append(audio(stem))
    assert tuple(map(sum, zip(*stems, strict=True))) == chime
    def magnitude(samples, hz):
        phase = -2j * math.pi * hz / 16000
        return abs(sum(x * cmath.exp(phase * i) for i, x in enumerate(samples))) * 2 / len(samples)

    for voice in ["sine", "organ", "bell", "pad"]:
        score.write_text(f"tempo 120\n{voice} 60 A4:72\n")
        take = Path(directory) / f"{voice}.wav"
        run("render", score, take)
        signal = audio(take)
        middle = signal[4000:20000]
        fundamental = magnitude(middle, 440)
        assert fundamental > 1000
        if voice == "sine":
            assert 19500 < fundamental < 19800
            assert magnitude(middle, 1320) < fundamental * 0.003
        elif voice == "organ":
            assert 0.49 < magnitude(middle, 880) / fundamental < 0.51
        elif voice == "bell":
            assert magnitude(signal[:4000], 440) > 3 * magnitude(signal[-4000:], 440)
        else:
            assert magnitude(middle, 438) > fundamental * 0.3
            assert magnitude(middle, 442) > fundamental * 0.3
    measured = run("meter", "examples/chime.loom").decode().strip()
    rms = math.isqrt(sum(x * x for x in chime) // len(chime))
    bias = int(sum(chime) / len(chime))
    assert measured == f"mono: peak {max(map(abs,chime))}, RMS {rms}, DC {bias}, clipped 0/{len(chime)}"
    score.write_text("tempo 120\nsquare 100@25 A4:2\nsquare 100@25 A4:2\n")
    normalized = score.with_name("normalized.wav")
    run("normalize", score, 90, normalized)
    signal = audio(normalized, 2)
    assert min(signal[::2]) == -29490 and min(signal[1::2]) == -14745
    project = score.with_suffix(".slp")
    studio = score.with_name("studio.wav")
    run("grid", "examples/jetty.loom", project)
    run("mix", project, studio)
    assert studio.read_bytes() == (Path(directory) / "jetty.wav").read_bytes()
    restored = score.with_name("restored.loom")
    transcribed = score.with_name("transcribed.wav")
    run("transcribe", project, restored)
    run("render", restored, transcribed)
    assert studio.read_bytes() == transcribed.read_bytes()
