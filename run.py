#!/usr/bin/env python3
"""Run Marine Passport locally (no dependencies). Opens http://localhost:8765/

Port 8765 is the CANONICAL origin: every launcher (Marine Passport.command,
Marine Passport.bat, marine-passport.sh) and the file:// guard in index.html
point here, so a user's data never splits across browser origins.
If 8765 is already serving, we assume the app is already running and just
open the browser — we never start a second server on a different port.
"""
import http.server, os, socket, sys, threading, webbrowser

PORT = 8765
DIR = os.path.dirname(os.path.abspath(__file__))

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=DIR, **kw)
    def log_message(self, *a): pass

def port_in_use(port):
    with socket.socket() as s:
        s.settimeout(0.5)
        try:
            s.connect(('127.0.0.1', port))
            return True
        except OSError:
            return False

if __name__ == '__main__':
    os.chdir(DIR)
    url = f'http://localhost:{PORT}/index.html'
    if port_in_use(PORT):
        print(f'Marine Passport is already running at {url}')
        webbrowser.open(url)
        sys.exit(0)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), Handler)
    print(f'Marine Passport running at {url}')
    print('Close this window or press Ctrl+C to stop.')
    threading.Timer(0.4, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()