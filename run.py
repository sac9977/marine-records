#!/usr/bin/env python3
"""Run Marine Records locally (no dependencies). Opens http://localhost:8765/"""
import http.server, os, socket, sys, webbrowser, threading

PORT = 8765
DIR = os.path.dirname(os.path.abspath(__file__))

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=DIR, **kw)
    def log_message(self, *a): pass

def free_port(start):
    p = start
    while p < start + 20:
        with socket.socket() as s:
            try:
                s.bind(('127.0.0.1', p)); return p
            except OSError:
                p += 1
    return start

if __name__ == '__main__':
    os.chdir(DIR)
    port = free_port(PORT)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler)
    url = f'http://127.0.0.1:{port}/index.html'
    print(f'Marine Records running at {url}')
    print('Close this window or press Ctrl+C to stop.')
    threading.Timer(0.4, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
