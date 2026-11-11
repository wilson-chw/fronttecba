from __future__ import annotations

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse


DIST_DIR = Path(__file__).resolve().parent / "dist"
HOST = "127.0.0.1"
PORT = 4173


class SpaHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(DIST_DIR), **kwargs)

    def _resolve_path(self) -> None:
        parsed = urlparse(self.path)
        request_path = unquote(parsed.path.lstrip("/"))
        candidate = DIST_DIR / request_path

        if parsed.path == "/" or candidate.exists():
            return

        self.path = "/index.html"

    def do_GET(self) -> None:
        self._resolve_path()
        super().do_GET()

    def do_HEAD(self) -> None:
        self._resolve_path()
        super().do_HEAD()


def main() -> None:
    server = ThreadingHTTPServer((HOST, PORT), SpaHandler)
    print(f"Serving SPA dist on http://{HOST}:{PORT}")
    server.serve_forever()


if __name__ == "__main__":
    main()
