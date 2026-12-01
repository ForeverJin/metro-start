#!/usr/bin/env python3
"""Metro Start static server with a small JSON API for persisted state."""

import http.server
import json
import os
import socket
import socketserver
import sys
from pathlib import Path

import sqlstore

ROOT = Path(__file__).resolve().parent
PORT = int(os.environ.get("METRO_START_PORT", "4173"))
MAX_BODY = 1024 * 1024
STATE_KEYS = {"groups", "bookmarks", "settings"}
BLOCKED_NAMES = {
    "config.json",
    ".env",
    ".env.example",
    "serve.py",
    "sqlstore.py",
    "requirements.txt",
    "Dockerfile",
    "docker-compose.yml",
}
BLOCKED_PREFIXES = ("data/",)


class DualStackServer(socketserver.ThreadingTCPServer):
    address_family = socket.AF_INET6
    allow_reuse_address = True
    daemon_threads = True

    def server_bind(self):
        self.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0)
        super().server_bind()


class Handler(http.server.SimpleHTTPRequestHandler):
    store = None

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    # -- helpers ---------------------------------------------------------

    def _route(self) -> str:
        return self.path.split("?", 1)[0]

    def _blocked_path(self, path: str) -> bool:
        relative = path.lstrip("/")
        if not relative or relative == "/":
            return False
        if relative in BLOCKED_NAMES:
            return True
        return any(relative.startswith(prefix) for prefix in BLOCKED_PREFIXES) or relative.endswith(
            (".db", ".db-wal", ".db-shm")
        )

    def send_json(self, payload, status=200):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _read_json_body(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return None, "invalid Content-Length"
        if length <= 0:
            return None, "empty request body"
        if length > MAX_BODY:
            return None, f"request body exceeds {MAX_BODY} bytes"
        try:
            return json.loads(self.rfile.read(length).decode("utf-8")), None
        except (UnicodeDecodeError, json.JSONDecodeError):
            return None, "request body is not valid JSON"

    def _base_revision(self, body):
        header = self.headers.get("If-Match")
        if header:
            value = header.strip().strip('"')
            if value == "*":
                return None
            try:
                return int(value)
            except ValueError:
                return -1
        value = body.get("baseRevision") if isinstance(body, dict) else None
        if value is None:
            return None
        try:
            return int(value)
        except (TypeError, ValueError):
            return -1

    # -- HTTP verbs ------------------------------------------------------

    def do_GET(self):
        route = self._route()
        if route == "/api/health":
            try:
                _, revision, _ = self.store.get()
                self.send_json({"ok": True, "backend": self.store.backend, "revision": revision})
            except sqlstore.StoreError as error:
                self.send_json({"ok": False, "error": str(error)}, 503)
            return
        if route == "/api/state":
            try:
                data, revision, updated_at = self.store.get()
            except sqlstore.StoreError as error:
                self.send_json({"error": str(error)}, 503)
                return
            self.send_json(
                {
                    "data": data,
                    "revision": revision,
                    "updatedAt": updated_at,
                    "storage": self.store.describe(),
                }
            )
            return
        if route.startswith("/api/"):
            self.send_json({"error": "not found"}, 404)
            return
        if self._blocked_path(route):
            self.send_error(404)
            return
        super().do_GET()

    def do_HEAD(self):
        route = self._route()
        if route.startswith("/api/"):
            self.send_response(405)
            self.send_header("Allow", "GET, PUT")
            self.end_headers()
            return
        if self._blocked_path(route):
            self.send_error(404)
            return
        super().do_HEAD()

    def do_PUT(self):
        if self._route() != "/api/state":
            self.send_json({"error": "not found"}, 404)
            return
        body, error = self._read_json_body()
        if error:
            self.send_json({"error": error}, 400)
            return
        if not isinstance(body, dict) or not STATE_KEYS.issubset(body):
            self.send_json({"error": "body must contain groups, bookmarks and settings"}, 400)
            return
        if not isinstance(body["groups"], list) or not isinstance(body["bookmarks"], list) or not isinstance(
            body["settings"], dict
        ):
            self.send_json({"error": "groups and bookmarks must be arrays, settings an object"}, 400)
            return

        base_revision = self._base_revision(body)
        if base_revision == -1:
            self.send_json({"error": "invalid revision"}, 400)
            return

        try:
            revision = self.store.put(
                {
                    "groups": body["groups"],
                    "bookmarks": body["bookmarks"],
                    "settings": body["settings"],
                },
                base_revision,
            )
        except sqlstore.ConflictError as error:
            self.send_json(
                {
                    "error": "state revision conflict",
                    "data": error.current_data,
                    "revision": error.current_revision,
                },
                409,
            )
            return
        except sqlstore.StoreError as error:
            self.send_json({"error": str(error)}, 503)
            return

        self.send_json({"revision": revision})

    def do_POST(self):
        if self._route().startswith("/api/"):
            self.send_json({"error": "method not allowed"}, 405)
            return
        self.send_error(405)

    def log_message(self, format, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), format % args))


def main():
    try:
        config = sqlstore.load_config()
        store = sqlstore.create_store(config)
    except sqlstore.StoreError as error:
        print(f"Metro Start cannot start: {error}", file=sys.stderr)
        return 1

    Handler.store = store
    httpd = DualStackServer(("::", PORT), Handler)
    print(
        f"Serving {ROOT} on [::]:{PORT} (dual-stack), backend={store.backend}",
        flush=True,
    )
    try:
        httpd.serve_forever()
    finally:
        httpd.server_close()
        store.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
