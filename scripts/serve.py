"""Local preview server for site/ that disables browser caching, so a rebuild always shows up.
Serves under the same BASE path as the live site (see build_pages.py), so links behave identically.

  .venv/bin/python scripts/serve.py        # http://127.0.0.1:8790/nirvana-overseas-website/
"""
import functools, http.server, sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "site"


sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_pages import BASE  # noqa: E402


class NoCache(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if BASE and not (self.path == BASE or self.path.startswith(BASE + "/")):
            self.send_response(302); self.send_header("Location", BASE + "/"); self.end_headers(); return
        if BASE: self.path = self.path[len(BASE):] or "/"
        super().do_GET()

    do_HEAD = do_GET

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, max-age=0")
        super().end_headers()


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8790
http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(NoCache, directory=str(SITE))).serve_forever()
