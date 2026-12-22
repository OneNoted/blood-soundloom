import hashlib
import re
import subprocess
import tempfile
from pathlib import Path

from build_player import document, package
from headless import headless


def playback(root, html, viewport):
    script = Path("tools/player_check.js").read_text()
    page = root / "exercise.html"
    page.write_text(html.replace("</body>", f"<script>{script}</script></body>"))
    result = headless(root,page.as_uri(),viewport)
    match = re.search(r"<body[^>]*>PASS ([0-9a-f]{64}) ([0-9a-f]{64}) ([0-9a-f]{64})", result)
    assert match, result.partition("<body")[2][:500]
    return match.groups()


def wave(staff, command, *args):
    out = staff.with_suffix("." + command + ".wav")
    subprocess.run(["transfusion","run","--",command,staff,*args,out],check=True)
    return hashlib.sha256(out.read_bytes()).hexdigest()


def compare(root):
    staff = root / "practice.staff"
    staff.write_text(
        "tempo 135\nrate 24000\nat 48 110\nkey D minor\nmeter 2/4\n"
        "patch flute organ 42 100 50 88\npart Air 2 G3 A5 flute 25@62\n"
        "| F4+A4:36!75 E4:12\n| D4:48\npart Bass mono C2 C4 pluck 20@35\n| D2:48\n| A2:48\n"
    )
    html = package(document(staff))
    desktop = playback(root, html, "1360,960")
    assert desktop == playback(root, html, "412,915")
    assert desktop == (wave(staff,"render"),wave(staff,"stem","1"),wave(staff,"slice","48","96"))
    selected = playback(root, package(document(staff,"Air")), "1360,960")
    assert selected[0] == desktop[1]
    tied = root / "tied.staff"
    tied.write_text(
        "tempo 117\nrate 24000\nat 96 89\nkey C major\nmeter 4/4\n"
        "part Air 2 G3 A5 triangle 28@35\n| E4+G4:72!65 ~:24\n| ~:72 F4:24\n"
        "part Bass mono C2 C4 pluck 20@60\n| C3:96\n| ~:96\n"
    )
    direct = root / "direct.loom"
    direct.write_text("tempo 117\nrate 24000\nat 96 89\ntriangle 28@35 E4+G4:168!65 F4:24\npluck 20@60 C3:192\n")
    tied_hash = playback(root, package(document(tied)), "1360,960")
    assert tied_hash == (wave(direct,"render"),wave(direct,"stem","1"),wave(direct,"slice","96","192"))
    mono = root / "mono.staff"
    mono.write_text("tempo 120\nkey C major\nmeter 1/4\npart Tune mono C4 C6 sine 20\n| A4\n| B4")
    assert playback(root, package(document(mono)), "1360,960")[0] == wave(mono,"render")


with tempfile.TemporaryDirectory() as folder:
    compare(Path(folder))
print("Desktop and mobile playback, isolated parts, tempo, clicks, WAV and range bytes matched")
