import base64
import hashlib
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from build_arranger import assemble


def exercise(root, viewport, project):
    page = root / "exercise.html"
    script = Path("tools/arranger_check.js").read_text()
    page.write_text(assemble(project).replace("</body>", f"<script>{script}</script></body>"))
    result = subprocess.run(
        [
            os.environ.get("CHROMIUM", "chromium"),
            "--headless", "--no-first-run", "--disable-background-networking",
            "--disable-gpu", "--disable-extensions", "--mute-audio",
            "--autoplay-policy=no-user-gesture-required",
            f"--window-size={viewport}", f"--user-data-dir={root / 'profile'}",
            "--virtual-time-budget=5000", "--dump-dom", page.as_uri(),
        ],
        env={**os.environ, "XDG_CONFIG_HOME": str(root), "CHROMIUM_USER_FLAGS": ""},
        capture_output=True, text=True, timeout=30, check=True,
    )
    match = re.search(
        r"<body[^>]*>PASS ([0-9a-f]{64}) ([0-9a-f]{64}) ([0-9a-f]{64}) ([A-Za-z0-9+/=]+)",
        result.stdout,
    )
    assert match, result.stdout.partition("<body")[2][:500]
    print("Arranger", viewport, "passed")
    return match.groups()


def bounce(project, name, *args):
    out = project.parent / name
    subprocess.run(["transfusion", "run", "--", "bounce", project, out, *args], check=True)
    return hashlib.sha256(out.read_bytes()).hexdigest()


with tempfile.TemporaryDirectory() as folder:
    root = Path(folder)
    shutil.copy("examples/chime.loom", root)
    project = root / "overlap.mix"
    shutil.copy("examples/overlap.mix", project)
    desktop = exercise(root, "1360,960", project)
    assert exercise(root, "412,915", project) == desktop
    before, after, stem, text = desktop
    edited = root / "edited.mix"
    edited.write_bytes(base64.b64decode(text))
    assert bounce(project, "before.wav") == before
    assert bounce(edited, "after.wav") == after
    assert bounce(edited, "stem.wav", "track", "west", "range", "101", "8703") == stem
print("Native and browser mix, edited arrangement, marker and stem bytes matched")
