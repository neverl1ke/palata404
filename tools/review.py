"""Run the review menu on loopback. No Git, extraction or third-party modules needed."""
import json
import mimetypes
import shutil
import threading
import webbrowser
from contextlib import ExitStack
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
HERE = ROOT / 'tools' / 'review'
PORTS = {'game': 4040, 'gear': 4041, 'weapon': 4042, 'cases': 4043}
HOME = 'http://127.0.0.1:4040/'
MEDIA = {p.name: p for p in HERE.iterdir() if p.suffix in ('.jpg', '.png')}


class Handler(BaseHTTPRequestHandler):
    def log_request(self, code='-', size='-'):
        if int(code) >= 400:
            super().log_request(code, size)

    def do_GET(self):
        self.serve(True)

    def do_HEAD(self):
        self.serve(False)

    def serve(self, body):
        path = unquote(urlsplit(self.path).path).lstrip('/')
        if not path:
            path = 'menu.html' if self.server.is_home else 'play.html'
        # Requests can only address known game files or the review illustrations.
        if self.server.is_home and (path == 'menu.html' or path in MEDIA):
            file = HERE / path
        elif path in self.server.files:
            file = ROOT / path
        elif path == 'favicon.ico':
            self.send_response(204)
            self.end_headers()
            return
        else:
            return self.send_error(404)
        member = self.server.files.get(path)
        try:
            if member:
                size = self.server.archive.getinfo(member).file_size
                data = self.server.archive.open(member)
            else:
                size = file.stat().st_size
                data = file.open('rb')
        except (KeyError, FileNotFoundError):
            return self.send_error(404)
        with data:
            content_type = mimetypes.guess_type(path)[0] or 'application/octet-stream'
            if file.suffix in ('.js', '.mjs'):
                content_type = 'text/javascript'
            self.send_response(200)
            self.send_header('Content-Type', content_type)
            self.send_header('Content-Length', str(size))
            self.send_header('Cache-Control', 'no-cache')
            self.end_headers()
            if body:
                try:
                    shutil.copyfileobj(data, self.wfile)
                except (BrokenPipeError, ConnectionResetError):
                    pass  # Scene closed while its artwork was loading.


def run():
    ThreadingHTTPServer.request_queue_size = 128
    with ExitStack() as stack:
        archive = stack.enter_context(ZipFile(HERE / 'snapshots.zip'))
        versions = json.loads(archive.read('manifest.json'))
        servers = []
        # Separate browser origins prevent old save formats from affecting the game.
        for variant, port in PORTS.items():
            try:
                server = stack.enter_context(ThreadingHTTPServer(('127.0.0.1', port), Handler))
            except OSError as error:
                raise SystemExit(f'Не вдалося відкрити порт {port}. {error}') from error
            server.is_home = variant == 'game'
            server.files = versions[variant]['files']
            server.archive = archive
            servers.append(server)
        for server in servers:
            threading.Thread(target=server.serve_forever, daemon=True).start()
            stack.callback(server.shutdown)
        print(f'Палата 404  •  {HOME}  •  Ctrl+C для зупинки', flush=True)
        webbrowser.open(HOME)
        try:
            threading.Event().wait()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    run()
