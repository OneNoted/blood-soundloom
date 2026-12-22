import argparse
import base64
import html
import subprocess
import tempfile
from pathlib import Path


def frozen(project):
    if project.suffix.lower() == ".slx":
        return project.read_bytes()
    with tempfile.TemporaryDirectory() as folder:
        output = Path(folder) / "music.slx"
        subprocess.run(["transfusion", "run", "--", "freeze", project, output], check=True)
        return output.read_bytes()


def assemble(project):
    source = Path("arranger")
    html_text = (source / "index.html").read_text()
    scripts = ["engine.js", "transport.js", "timeline.js", "editor.js"]
    parts = {
        "ARRANGER_CSS": (source / "arranger.css").read_text(),
        "ARRANGER_JS": "\n".join((source / name).read_text() for name in scripts),
        "ARRANGER_WASM": base64.b64encode(Path("build/studio.wasm").read_bytes()).decode(),
        "ARRANGER_PROJECT": base64.b64encode(frozen(project)).decode(),
        "ARRANGER_NAME": html.escape(project.stem),
    }
    for key, value in parts.items():
        html_text = html_text.replace(key, value)
    return html_text


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Build an offline multitrack editor.")
    parser.add_argument("project", nargs="?", type=Path, default=Path("examples/night-ferry/night-ferry.mix"))
    output = Path("build/arranger.html")
    output.write_text(assemble(parser.parse_args().project))
    print(output)
