import argparse
import base64
import subprocess
import tempfile
from pathlib import Path


def document(project, part=None):
    with tempfile.TemporaryDirectory() as folder:
        output = Path(folder) / "sheet.html"
        args = ["transfusion", "run", "--", "practice", project, output]
        if part:
            args.append(part)
        subprocess.run(args, check=True)
        return output.read_text()


def package(page, editor=False):
    ui = Path("practice")
    view = (ui / "player.html").read_text()
    styles = (ui / "player.css").read_text()
    scripts = ["engine.js", "player.js"]
    if editor:
        view += (ui / "editor.html").read_text()
        styles += (ui / "editor.css").read_text()
        scripts.extend(["editor.js","keys.js","workshop.js"])
    runtime = "\n".join((ui / name).read_text() for name in scripts)
    wasm = base64.b64encode(Path("build/studio.wasm").read_bytes()).decode()
    script = f"<script type='application/octet-stream' id='module'>{wasm}</script><script>{runtime}</script>"
    return (
        page.replace("</head>", f"<style>{styles}</style></head>")
        .replace("<body>", f"<body>{view}<article id='paper'>")
        .replace("</body>", f"</article>{script}</body>")
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Build an offline score player.")
    parser.add_argument("project", nargs="?", type=Path, default=Path("examples/staff/glass-house.staff"))
    parser.add_argument("part", nargs="?")
    args = parser.parse_args()
    output = Path("build/player.html")
    output.write_text(package(document(args.project, args.part)))
    print(output)
