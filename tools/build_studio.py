import argparse
import base64
import subprocess
import tempfile
from pathlib import Path


def project_bytes(path):
    if path is None:
        return b""
    commands = {".loom": "grid", ".staff": "grid", ".slt": "pack", ".mid": "import", ".midi": "import"}
    with tempfile.TemporaryDirectory() as directory:
        project = Path(directory) / "session.slp"
        if path.suffix.lower() == ".slb":
            subprocess.run(
                ["transfusion", "run", "--", "bank", path], stdout=subprocess.DEVNULL, check=True
            )
            return path.read_bytes()
        if path.suffix.lower() == ".slp":
            subprocess.run(
                ["transfusion", "run", "--", "unpack", path, project.with_suffix(".slt")],
                check=True,
            )
            return path.read_bytes()
        command = commands.get(path.suffix.lower())
        if not command:
            raise SystemExit("Expected a .slp, .slb, .slt, .loom, .staff or .mid file")
        subprocess.run(["transfusion", "run", "--", command, path, project], check=True)
        return project.read_bytes()


def assemble(project=None):
    source = Path("studio")
    build = Path("build")
    html = (source / "index.html").read_text()
    scripts = ("engine.js", "roll.js", "keyboard.js", "sampler.js", "editor.js")
    parts = {
        "STUDIO_WASM": base64.b64encode((build / "studio.wasm").read_bytes()).decode(),
        "STUDIO_PROJECT": base64.b64encode(project_bytes(project)).decode(),
        "STUDIO_CSS": (source / "studio.css").read_text(),
        "STUDIO_JS": "\n".join((source / name).read_text() for name in scripts),
    }
    for name, text in parts.items():
        html = html.replace(name, text)
    return html


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Build a single-file offline sequencer.")
    parser.add_argument("project", nargs="?", type=Path)
    args = parser.parse_args()
    output = Path("build/session.html" if args.project else "build/soundloom.html")
    output.write_text(assemble(args.project))
    print(output)
