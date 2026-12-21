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


with tempfile.TemporaryDirectory() as temp:
    root = Path(temp)
    containers(root)
    markers(root)
print("PCM widths, stereo layout and malformed RIFF checks passed")
