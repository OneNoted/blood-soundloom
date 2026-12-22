import argparse
import csv
import json
import re
import subprocess
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from build_player import package


MAX_SCORE = 1048576
EXAMPLES = {
    "Glass House": "glass-house.staff",
    "Workshop · Lantern Waltz": "lantern-draft.staff",
    "Lantern Waltz": "lantern-waltz.staff",
    "Copper Steps": "copper-steps.staff",
    "Blue Hour": "blue-hour.staff",
    "Late Light": "late-light.staff",
    "High Wire": "high-wire.staff",
    "Sunroom": "sunroom.staff",
    "Cloister template": "cloister.choir",
    "Exercise · Pitch and meter": "unrehearsed.staff",
    "Exercise · Voice leading": "open-fifths.staff",
}
ACTIONS = {"pitch","add","remove","shift","borrow","split","velocity","duration","rest","unfold","fill","divide","tie","detach"}


def read_score(path):
    if path.stat().st_size > MAX_SCORE:
        raise ValueError("Choose a score up to 1 MiB")
    return path.read_text()


def run(command, source, output, *arguments):
    result = subprocess.run(
        ["transfusion","run","--",command,source,output,*arguments],
        stdin=subprocess.DEVNULL, capture_output=True, timeout=16,
    )
    if result.returncode:
        message = result.stderr.decode(errors="replace").strip()
        raise ValueError(message.replace(str(source),"Score")[:4096] or "Score processing failed")


def edit_arguments(data):
    action = data.get("action")
    value = data.get("value","")
    numbers = [data.get(key) for key in ["line","column","key"]]
    if not all(type(n) is int and 0 <= n <= MAX_SCORE for n in numbers):
        raise ValueError("Select an event first")
    if not isinstance(action,str) or action not in ACTIONS:
        raise ValueError("Unknown note adjustment")
    if not isinstance(value,str) or not re.fullmatch(r"[A-Za-z0-9?#-]{0,16}",value):
        raise ValueError("Choose one pitch or numeric value")
    return [*map(str,numbers),action,value]


def process(route, data):
    text = data.get("source")
    if not isinstance(text,str) or len(text.encode()) > MAX_SCORE:
        raise ValueError("Choose a score up to 1 MiB")
    part = data.get("part","")
    if not isinstance(part,str) or not re.fullmatch(r"(?:[A-Za-z_][A-Za-z0-9_]{0,47})?",part):
        raise ValueError("Unknown part name")
    with tempfile.TemporaryDirectory() as folder:
        root = Path(folder)
        source = root / "score.staff"
        source.write_text(text)
        if route == "/fromxml":
            changed = root / "imported.staff"
            run("fromxml",source,changed)
            return "text/plain", read_score(changed).encode()
        if route in {"/suggest","/resolve"}:
            issue = data.get("issue")
            if type(issue) is not int or not 1 <= issue <= 32:
                raise ValueError("Choose an issue")
            if route == "/suggest":
                report = root / "suggestions.csv"
                run("suggest",source,report,str(issue))
                with report.open() as fp:
                    return "application/json", json.dumps(list(csv.DictReader(fp))).encode()
        if route in {"/keys","/rekey"}:
            policy = data.get("policy","together")
            if policy not in ("fit","together","up","down"):
                raise ValueError("Choose a transposition policy")
        if route == "/keys":
            report = root / "keys.csv"
            run("keys",source,report,policy)
            with report.open() as fp:
                return "application/json", json.dumps(list(csv.DictReader(fp))).encode()
        if route in {"/adjust","/voice","/rekey","/register","/resolve"}:
            changed = root / "edited.staff"
            if route == "/voice":
                run("voice",source,changed)
            elif route == "/resolve":
                choice = data.get("choice")
                if type(choice) is not int or not 1 <= choice <= 3:
                    raise ValueError("Choose a pitch alternative")
                run("resolve",source,changed,str(issue),str(choice))
            elif route == "/rekey":
                key = data.get("tonic")
                if not isinstance(key,str) or not re.fullmatch(r"[A-G][#b]?",key):
                    raise ValueError("Choose a tonic")
                run("rekey",source,changed,key,policy)
            elif route == "/register":
                name = data.get("line")
                shift = data.get("octaves")
                if not isinstance(name,str) or not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]{0,47}",name):
                    raise ValueError("Choose a part")
                if shift not in ("1","-1"):
                    raise ValueError("Choose one octave up or down")
                run("register",source,changed,name,shift)
            else:
                run("adjust",source,changed,*edit_arguments(data))
            text = read_score(changed)
            source = changed
        if route == "/musicxml":
            output = root / "score.musicxml"
            run("musicxml",source,output,*([part] if part else []))
            return "application/vnd.recordare.musicxml+xml", output.read_bytes()
        if route == "/midi":
            output = root / "score.mid"
            run("midi",source,output)
            return "audio/midi", output.read_bytes()
        page = root / "review.html"
        run("review",source,page,*([part] if part else []))
        document = page.read_text()
        if route == "/player":
            if "<template id='plan'>" not in document or "id='issues'" in document:
                raise ValueError("Check the score before exporting a player")
            return "text/html",package(document).encode()
        return "application/json", json.dumps({"source":text,"page":document}).encode()


class LocalEditor(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send(self, code, kind, body):
        self.send_response(code)
        self.send_header("Content-Type",kind)
        self.send_header("Content-Length",str(len(body)))
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Content-Security-Policy","default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.headers.get("Host") != self.server.authority:
            return self.send(403,"text/plain",b"Local access only")
        if self.path == "/":
            return self.send(200,"text/html",self.server.page)
        if self.path == "/scores":
            return self.send(200,"application/json",self.server.library)
        self.send(404,"text/plain",b"Unknown request")

    def do_POST(self):
        if self.headers.get("Host") != self.server.authority or self.headers.get("Origin") != "http://"+self.server.authority:
            return self.send(403,"text/plain",b"Use the local editor page")
        if self.path not in {"/review","/adjust","/voice","/midi","/player","/musicxml","/fromxml","/keys","/rekey","/register","/suggest","/resolve"}:
            return self.send(404,"text/plain",b"Unknown request")
        if self.headers.get_content_type() != "application/json":
            return self.send(415,"text/plain",b"Expected JSON")
        try:
            size = int(self.headers.get("Content-Length","0"))
            if not 0 < size <= MAX_SCORE*6+1024:
                raise ValueError("Bad request length")
            self.connection.settimeout(8)
            data = json.loads(self.rfile.read(size))
            if not isinstance(data,dict):
                raise ValueError("Expected a score")
            with self.server.renderer:
                kind, result = process(self.path,data)
        except (ValueError,RecursionError) as error:
            return self.send(422,"text/plain",str(error).encode(errors="replace"))
        except (OSError,subprocess.TimeoutExpired):
            return self.send(503,"text/plain",b"Could not process this score within the local limits")
        self.send(200,kind,result)


def make_server(project, port=0):
    page = package("<!doctype html><html lang='en'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width, initial-scale=1'><title>Soundloom</title></head><body></body></html>",True)
    library = {name:read_score(Path("examples/staff") / path) for name,path in EXAMPLES.items()}
    initial = next(iter(library))
    if project:
        initial = project.stem
        library[initial] = read_score(project)
    server = ThreadingHTTPServer(("127.0.0.1",port),LocalEditor)
    server.authority = f"127.0.0.1:{server.server_port}"
    server.page = page.encode()
    server.library = json.dumps({"initial":initial,"scores":library}).encode()
    server.renderer = threading.Lock()
    return server


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run the local score editor.")
    parser.add_argument("project",nargs="?",type=Path)
    parser.add_argument("--port",type=int,default=0)
    options = parser.parse_args()
    with make_server(options.project,options.port) as editor:
        print(f"Open http://{editor.authority}/ and press Ctrl+C here to stop.",flush=True)
        try:
            editor.serve_forever()
        except KeyboardInterrupt:
            pass
