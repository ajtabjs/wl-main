#!/usr/bin/env python3
"""Static host for the offline Minellion mirror.

    python3 server.py              # http://127.0.0.1:8000/
    python3 server.py -p 9000 --prefix /minellion
"""
import argparse
import http.server
import os
import pathlib
import socketserver

ROOT = pathlib.Path(__file__).resolve().parent
PREFIX = ''

MIME = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".webmanifest": "application/manifest+json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".ico": "image/x-icon",
    ".ttf": "font/ttf",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".mp3": "audio/mpeg",
    ".ogg": "audio/ogg",
    ".wav": "audio/wav",
    ".wasm": "application/wasm",
    ".txt": "text/plain; charset=utf-8",
    ".md": "text/plain; charset=utf-8",
    ".xml": "application/xml",
}


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(ROOT), **kw)

    def translate_path(self, path):
        if PREFIX:
            if not path.startswith(PREFIX):
                return str(ROOT / "__missing__")
            path = path[len(PREFIX):] or "/"
        p = path.split("?", 1)[0].split("#", 1)[0].lstrip("/")
        target = ROOT / p
        if p and target.is_file():
            return str(target)
        if p and (ROOT / p / "index.html").is_file():
            return str(ROOT / p / "index.html")
        if p and (ROOT / (p + ".html")).is_file():
            return str(ROOT / (p + ".html"))
        if not p:
            return str(ROOT / "index.html")
        return str(target)

    def guess_type(self, path):
        ext = os.path.splitext(path)[1].lower()
        if ext in MIME:
            return MIME[ext]
        if ext == "" and os.path.isfile(path):
            return "application/json; charset=utf-8"
        return super().guess_type(path)

    def log_message(self, fmt, *args):
        pass


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("-p", "--port", type=int, default=8000)
    ap.add_argument("--bind", default="127.0.0.1")
    a = ap.parse_args()
    with socketserver.ThreadingTCPServer((a.bind, a.port), Handler) as httpd:
        httpd.allow_reuse_address = True
        print(f"serving {ROOT} at http://{a.bind}:{a.port}{PREFIX or '/'}")
        httpd.serve_forever()


if __name__ == "__main__":
    main()
