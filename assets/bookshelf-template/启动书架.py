#!/usr/bin/env python3
"""从当前位置启动/复用本地书架；服务在独立后台进程中运行。"""
import argparse
try:
    import fcntl
except ImportError:
    fcntl = None
from functools import partial
import hashlib
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import subprocess
import sys
import time
from urllib.request import urlopen
import webbrowser

ROOT = Path(__file__).resolve().parent
IDENTITY = hashlib.sha256(str(ROOT).encode()).hexdigest()[:16]
CACHE = Path.home() / '.cache' / 'private-photo-bookshelf' / IDENTITY
STATE = CACHE / 'server.json'


def running_url():
    try:
        data = json.loads(STATE.read_text())
        port = data['port']
        if not isinstance(port, int) or not 1 <= port <= 65535:
            return None
        url = 'http://127.0.0.1:%d/' % port
        with urlopen(url + '.bookshelf-status', timeout=0.6) as reply:
            status = json.load(reply)
        if status.get('identity') == IDENTITY:
            return url
    except (OSError, ValueError, KeyError):
        pass
    return None


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split('?', 1)[0] == '/.bookshelf-status':
            body = json.dumps({'identity': IDENTITY, 'pid': os.getpid()}).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(body)
        else:
            super().do_GET()

    def log_message(self, *_):
        pass


def serve(preferred_port=8775):
    CACHE.mkdir(parents=True, exist_ok=True)
    factory = partial(Handler, directory=str(ROOT))
    try:
        server = ThreadingHTTPServer(('127.0.0.1', preferred_port), factory)
    except OSError:
        if not preferred_port:
            raise
        server = ThreadingHTTPServer(('127.0.0.1', 0), factory)
    server.daemon_threads = True
    with server:
        state = {'identity': IDENTITY, 'port': server.server_address[1], 'pid': os.getpid()}
        temporary = STATE.with_suffix('.tmp')
        temporary.write_text(json.dumps(state))
        temporary.replace(STATE)
        server.serve_forever()


def launch():
    CACHE.mkdir(parents=True, exist_ok=True)
    with (CACHE / 'start.lock').open('a') as lock:
        if fcntl is not None:
            fcntl.flock(lock, fcntl.LOCK_EX)
        url = running_url()
        if url:
            return url
        command = [sys.executable, str(Path(__file__).resolve()), '--serve']
        with (CACHE / 'server.log').open('a') as log:
            subprocess.Popen(command, stdin=subprocess.DEVNULL, stdout=log, stderr=log,
                             start_new_session=True, close_fds=True)
        for _ in range(80):
            url = running_url()
            if url:
                return url
            time.sleep(0.1)
        raise RuntimeError('书架未能启动。错误记录：' + str(CACHE / 'server.log'))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--serve', action='store_true')
    parser.add_argument('--no-open', action='store_true')
    parser.add_argument('--issue', type=int)
    args = parser.parse_args()
    if args.serve:
        serve()
        return
    url = launch()
    if args.issue is not None:
        url += '?issue=%d' % args.issue
    print('私人影像书架：' + url, flush=True)
    print('服务已在后台运行，关闭本窗口或聊天不会停止书架。', flush=True)
    if not args.no_open:
        webbrowser.open(url)


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print('启动失败：' + str(error), file=sys.stderr)
        sys.exit(1)
