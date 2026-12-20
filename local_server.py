"""Runs the page, the API and the watcher on this computer. No AWS needed.

Build the page once: cd frontend && npm ci && npm run build
Run: python3 local_server.py, then open http://localhost:8000
Email alerts are printed here. The alert code is "local".
For live trains put RAILCORE_KEY=... in a file named .env next to this one.
"""
import functools
import http.server
import os
import pathlib
import sys
import threading
import time

ROOT = pathlib.Path(__file__).resolve().parent
PAGE = ROOT / "frontend" / "dist"
sys.path.insert(0, str(ROOT / "backend"))
os.environ.setdefault("ALERT_CODE", "local")
if (ROOT / ".env").exists():
    for line in (ROOT / ".env").read_text().splitlines():
        name, found, value = line.partition("=")
        if found and name.strip() == "RAILCORE_KEY":
            os.environ["RAILCORE_KEY"] = value.strip().strip("\"'")
if os.environ.get("RAILCORE_KEY"):
    os.environ["LIVE"] = "on"
import api
import store
import watcher

PORT = int(os.environ.get("PORT", 8000))
STORE = store.MemoryStore()


class Handler(http.server.SimpleHTTPRequestHandler):
    def answer(self):
        if not self.path.startswith(("/trips", "/pairs", "/health")):
            return super().do_GET() if self.command == "GET" else self.send_error(405)
        body = self.rfile.read(int(self.headers.get("content-length") or 0)).decode()
        reply = api.respond(STORE, {"rawPath": self.path.split("?")[0], "body": body,
                                    "requestContext": {"http": {"method": self.command}}}, time.time())
        self.send_response(reply["statusCode"])
        for name, value in reply["headers"].items():
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(reply["body"].encode())

    do_GET = do_POST = do_PATCH = do_DELETE = answer

    def log_message(self, *args):
        pass


def watch():
    while True:
        watcher.run(STORE, lambda subject, body: print(f"\n--- EMAIL: {subject}\n{body}\n---", flush=True), time.time())
        time.sleep(5)


if __name__ == "__main__":
    if not (PAGE / "index.html").exists():
        print("The page is not built yet. The API works, but for the page run: cd frontend && npm ci && npm run build", flush=True)
    threading.Thread(target=watch, daemon=True).start()
    print(f"Agli Train on http://localhost:{PORT}", flush=True)
    serve = functools.partial(Handler, directory=str(PAGE))
    http.server.ThreadingHTTPServer(("127.0.0.1", PORT), serve).serve_forever()
