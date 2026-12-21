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
        const snapshot = btoa(String.fromCharCode(...data))
        document.body.textContent = "SESSION " + snapshot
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
        session = re.search(r"<body[^>]*>SESSION ([A-Za-z0-9+\/=]+)", result.stdout)
        assert session, "Embedded session did not initialize"
        return base64.b64decode(session.group(1))
    match = re.search(r"<body[^>]*>PASS ([0-9a-f]{64}) ([A-Za-z0-9+/=]+) ([A-Za-z0-9+/=]+)", result.stdout)
    if not match:
        raise AssertionError(result.stdout.partition("<body")[2][:500])
    print("Studio", viewport, "passed")
    return match.group(1), base64.b64decode(match.group(2)), base64.b64decode(match.group(3))


with tempfile.TemporaryDirectory() as folder:
    root = Path(folder)
    digest, midi, data = exercise(root, "1360,960")
    assert exercise(root, "412,915") == (digest, midi, data)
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
    assert exercise(root, "1360,960", song) == expected.read_bytes()
    assert assemble(song) == assemble(expected)
    print("Embedded Jetty project matches the CLI grid")
