import base64
from pathlib import Path

source = Path("studio")
build = Path("build")
html = (source / "index.html").read_text()
parts = {
    "STUDIO_WASM": base64.b64encode((build / "studio.wasm").read_bytes()).decode(),
    "STUDIO_CSS": (source / "studio.css").read_text(),
    "STUDIO_JS": "\n".join((source / name).read_text() for name in ("engine.js", "roll.js", "keyboard.js", "editor.js")),
}
for name, text in parts.items():
    html = html.replace(name, text)
output = build / "soundloom.html"
output.write_text(html)
print(output)
