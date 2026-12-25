"""Serves the app on http://localhost:8437 while working on it.

Python's own server doesn't say how long files stay fresh, so browsers guess
and can keep running old code for days. This tells them to check every time.
"""
import http.server

PORT = 8437


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
