import csv
import os
import re
import subprocess
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path


def run(*args, expected=0):
    p = subprocess.run(["transfusion", "run", "--", *map(str, args)], capture_output=True, text=True)
    assert p.returncode == expected, p
    return p.stderr if expected else p.stdout


def inspect(root, name, selection, track):
    source = Path("examples/staff") / f"{name}.staff"
    page = root / f"{name}-{track}.html"
    events = root / f"{name}-{track}.csv"
    run("sheet", source, page, *selection)
    run("events", source, events)
    notes = {}
    for note in csv.DictReader(events.read_text().splitlines()):
        part = int(note["track"])-1
        if track is None or track == part:
            notes.setdefault(part, []).append(note)
    text = page.read_text()
    assert "<script" not in text and "@media print" in text
    systems = re.findall(r"<svg class='system'.*?</svg>", text)
    assert len(systems) >= 2
    count = 0
    previous = 0
    parts = set()
    for block in systems:
        svg = ET.fromstring(block)
        assert int(svg.attrib["data-first"]) == previous+1
        previous = int(svg.attrib["data-last"])
        for event in svg.findall(".//*[@class='event']"):
            for element in event.findall("./*[@class='note']"):
                part = int(element.attrib["data-part"])
                note = notes[part][int(element.attrib["data-note"])]
                assert note["key"] == element.attrib["data-key"]
                assert note["start_frame"] == event.attrib["data-start"]
                assert note["end_frame"] == event.attrib["data-end"]
                count += 1
                parts.add(part)
    assert count == sum(map(len, notes.values())) and parts == set(notes)
    return page


def print_pdf(root, page):
    out = root / "score.pdf"
    subprocess.run(
        [
            os.environ.get("CHROMIUM", "chromium"),
            "--headless", "--no-first-run", "--disable-background-networking",
            "--disable-gpu", "--disable-extensions", "--no-pdf-header-footer",
            f"--user-data-dir={root / 'profile'}", f"--print-to-pdf={out}", page.as_uri(),
        ],
        env={**os.environ, "XDG_CONFIG_HOME": str(root), "CHROMIUM_USER_FLAGS": ""},
        capture_output=True, timeout=30, check=True,
    )
    data = out.read_bytes()
    assert data.startswith(b"%PDF-") and data.rstrip().endswith(b"%%EOF")
    assert len(re.findall(rb"/Type\s*/Page\b",data)) >= 2


with tempfile.TemporaryDirectory() as folder:
    root = Path(folder)
    full = inspect(root, "sunroom", [], None)
    print_pdf(root, full)
    inspect(root, "copper-steps", ["Strings"], 2)
    inspect(root, "glass-house", [], None)
    run("sheet", "examples/staff/unrehearsed.staff", root / "bad.html", expected=2)
    assert not (root / "bad.html").exists()
print("Full score, individual parts, PDF pages and source events matched")
