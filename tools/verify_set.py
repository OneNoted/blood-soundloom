import struct
import subprocess
import tempfile
import wave
from pathlib import Path


def run(*args):
    return subprocess.check_output(["transfusion", "run", "--", *args])


def chunks(data):
    pos = 0
    while pos < len(data):
        kind, size = struct.unpack_from("<4sI", data, pos)
        pos += 8
        yield kind, data[pos:pos + size]
        pos += size + (size & 1)
    assert pos == len(data)


with tempfile.TemporaryDirectory() as folder:
    output = Path(folder) / "show.wav"
    run("concert", "examples/shore.set", output)
    data = output.read_bytes()
    assert data[:4] == b"RIFF" and data[8:12] == b"WAVE"
    assert struct.unpack_from("<I", data, 4)[0] == len(data) - 8
    parts = dict(chunks(data[12:]))
    cue = parts[b"cue "]
    assert struct.unpack_from("<I", cue)[0] == 5
    starts = [0, 20000, 34000, 213420, 322277]
    for i, start in enumerate(starts):
        assert struct.unpack_from("<II4sIII", cue, 4 + 24*i) == (i+1, start, b"data", 0, 0, start)
    labels = parts[b"LIST"]
    assert labels[:4] == b"adtl"
    names = []
    for i, (kind, body) in enumerate(chunks(labels[4:])):
        assert kind == b"labl" and body[-1] == 0
        assert struct.unpack_from("<I", body)[0] == i+1
        names.append(body[4:-1].decode())
    assert names == ["Chime", "Chime.2", "LowTide", "Lantern", "Return"]
    with wave.open(str(output)) as stream:
        assert stream.getparams()[:4] == (2, 2, 24000, 342277)
        first = stream.readframes(14000)
        stream.setpos(20000)
        assert any(first) and stream.readframes(14000) == first
        stream.setpos(316277)
        assert not any(stream.readframes(6000))
        assert any(stream.readframes(20000))
    print("Verified five named cues, repeated samples and exact 250 ms gap")
