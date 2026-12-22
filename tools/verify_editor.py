import tempfile
import threading
from pathlib import Path

from headless import headless
from rehearse import make_server


def exercise(server, root, viewport):
    result = headless(root,"http://"+server.authority+"/",viewport,12000)
    assert "<body>PASS editor" in result or ">PASS editor</body>" in result, result.partition("<body")[2][:500]
    print("Editor",viewport,"passed")


with tempfile.TemporaryDirectory() as folder, make_server(None) as server:
    script = Path("tools/editor_check.js").read_bytes()
    server.page = server.page.replace(b"</body>",b"<script>"+script+b"</script></body>")
    worker = threading.Thread(target=server.serve_forever,daemon=True)
    worker.start()
    try:
        exercise(server,Path(folder),"1440,960")
        exercise(server,Path(folder),"412,915")
    finally:
        server.shutdown()
        worker.join()
print("Visual edits, undo, draft diagnostics, score repairs, voicing and offline export passed")
