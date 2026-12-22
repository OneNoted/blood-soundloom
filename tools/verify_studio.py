import base64
import hashlib
import os
import re
import subprocess
import tempfile
import wave
from pathlib import Path


from build_studio import assemble


def exercise(root, viewport, project=None):
    if project:
        source = assemble(project)
        script = """
        async function verifySession() {
          const loaded = sessionBytes()
          const bytes = wavBytes()
          const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))
          if (sampleBank.length) {
            if (!samplePos(0)) throw Error("missing sample")
            $("empty").click()
            if (sampleBank.length) throw Error("sample in empty project")
            $("undo").click()
            if (sessionBytes().length !== loaded.length) throw Error("undo dropped bank")
            $("text").click()
            $("apply").click()
            if (!samplePos(0)) throw Error("tracker edit dropped bank")
            if (!wavBytes().every((n,i)=>n===bytes[i])) throw Error("tracker changed audio")
            const corrupt = loaded.slice()
            corrupt[size] = 0
            if (!readProject(corrupt) || !samplePos(0)) throw Error("corrupt bank accepted")
          }
          document.body.textContent = "SESSION " + btoa(String.fromCharCode(...loaded)) + " " +
            Array.from(digest,x=>x.toString(16).padStart(2,"0")).join("")
        }
        verifySession().catch(e=>document.body.textContent="FAIL "+e.stack)
        """
    else:
        source = Path("build/soundloom.html").read_text()
        script = Path("tools/studio_check.js").read_text()
    page = root / "exercise.html"
    page.write_text(source.replace("</body>", f"<script>{script}</script></body>"))
    result = subprocess.run(
        [
            os.environ.get("CHROMIUM", "chromium"),
            "--headless", "--no-first-run", "--disable-background-networking",
            "--disable-gpu", "--disable-extensions", "--mute-audio",
            "--autoplay-policy=no-user-gesture-required",
            f"--window-size={viewport}", f"--user-data-dir={root / 'profile'}",
            "--virtual-time-budget=3000", "--dump-dom", page.as_uri(),
        ],
        env={**os.environ, "XDG_CONFIG_HOME": str(root), "CHROMIUM_USER_FLAGS": ""},
        capture_output=True, text=True, timeout=30, check=True,
    )
    if project:
        session = re.search(r"<body[^>]*>SESSION ([A-Za-z0-9+\/=]+) ([0-9a-f]{64})", result.stdout)
        assert session, result.stdout.partition("<body")[2][:500]
        return base64.b64decode(session.group(1)), session.group(2)
    match = re.search(r"<body[^>]*>PASS ([0-9a-f]{64}) ([A-Za-z0-9+/=]+) ([A-Za-z0-9+/=]+) ([0-9a-f]{64}) ([A-Za-z0-9+/=]+)", result.stdout)
    if not match:
        raise AssertionError(result.stdout.partition("<body")[2][:500])
    print("Studio", viewport, "passed")
    return match.group(1), base64.b64decode(match.group(2)), base64.b64decode(match.group(3)), match.group(4), base64.b64decode(match.group(5))


with tempfile.TemporaryDirectory() as folder:
    root = Path(folder)
    desktop = exercise(root, "1360,960")
    assert exercise(root, "412,915") == desktop
    digest, midi, data, bank_digest, bank_data = desktop
    edited = root / "edited.slb"
    edited.write_bytes(bank_data)
    converted = root / "edited.wav"
    subprocess.run(["transfusion", "run", "--", "mix", edited, converted], check=True)
    assert hashlib.sha256(converted.read_bytes()).hexdigest() == bank_digest
    print("Waveform edits and sample playback match the native render")
    project = root / "take.slp"
    project.write_bytes(data)
    mid = root / "take.mid"
    subprocess.run(["transfusion", "run", "--", "perform", project, mid], check=True)
    assert mid.read_bytes() == midi
    assert midi.startswith(bytes.fromhex("4d546864 00000006 0001 0009 04b0"))
    assert midi.count(b"MTrk") == 9
    wav = root / "take.wav"
    subprocess.run(["transfusion", "run", "--", "mix", project, wav], check=True)
    assert hashlib.sha256(wav.read_bytes()).hexdigest() == digest
    with wave.open(str(wav)) as stream:
        assert stream.getparams()[:4] == (2, 2, 24000, 24000 * 480 // 137)
        assert any(stream.readframes(500))
    print("WebAssembly and CLI MIDI and WAV bytes match")
    song = Path("examples/jetty.loom")
    expected = root / "jetty.slp"
    subprocess.run(["transfusion", "run", "--", "grid", song, expected], check=True)
    assert exercise(root, "1360,960", song)[0] == expected.read_bytes()
    assert assemble(song) == assemble(expected)
    print("Embedded Jetty project matches the CLI grid")
    lane = root / "sampler.loom"
    lane.write_text("tempo 120\nsine 80@50 C4:6 A4:6 C5:12\n")
    grid = root / "sampler.slp"
    sample = root / "sample.wav"
    marked = root / "loop.wav"
    bank = root / "sampler.slb"
    rendered = root / "sampler.wav"
    with wave.open(str(sample), "wb") as stream:
        stream.setparams((1, 2, 24000, 0, "NONE", ""))
        stream.writeframes(bytes(range(128)) * 4)
    for args in [
        ("grid", lane, grid),
        ("edit", sample, marked, "root", "C4", "loop", "22", "197", "0"),
        ("bind", grid, "1", "auto", marked, bank),
        ("mix", bank, rendered),
    ]:
        subprocess.run(["transfusion", "run", "--", *args], check=True)
    loaded, digest = exercise(root, "1360,960", bank)
    assert loaded == bank.read_bytes()
    assert digest == hashlib.sha256(rendered.read_bytes()).hexdigest()
    print("Sample bank survives embedding, undo and tracker edits with byte-identical audio")
