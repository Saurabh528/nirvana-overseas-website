"""Download Instagram reels/posts (video + caption/engagement metadata) for analysis.

Usage:
  .venv/bin/python scripts/insta_download.py URL [URL ...]
  .venv/bin/python scripts/insta_download.py --browser chrome URL     # use your logged-in Chrome session
  .venv/bin/python scripts/insta_download.py -f urls.txt              # one URL per line

Each post is saved to research/instagram/<uploader>_<id>/ as:
  video.mp4      best available quality (merged with ffmpeg)
  info.json      caption, uploader, likes, views, comments count, duration, upload date
  thumbnail.jpg  cover image

Instagram often blocks logged-out requests; if a download fails with a login or
rate-limit error, retry with --browser chrome (or safari/firefox).
"""
import argparse
import json
import sys
from pathlib import Path

import yt_dlp

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUT = ROOT / "research" / "instagram"

KEEP_FIELDS = [
    "id", "webpage_url", "uploader", "uploader_id", "channel", "title", "description",
    "upload_date", "timestamp", "duration", "like_count", "view_count", "comment_count",
    "width", "height", "fps",
]


class _QuietLogger:
    def debug(self, msg): pass
    def info(self, msg): pass
    def warning(self, msg): pass
    def error(self, msg): pass


def download(url: str, out_dir: Path, browser: str | None) -> Path | None:
    opts = {
        "outtmpl": str(out_dir / "%(channel,uploader_id)s_%(id)s" / "video.%(ext)s"),
        "format": "bv*+ba/b",
        "merge_output_format": "mp4",
        "writethumbnail": True,
        "postprocessors": [{"key": "FFmpegThumbnailsConvertor", "format": "jpg"}],
        "noplaylist": False,  # carousel posts come through as playlists
        "quiet": True,
        "no_warnings": True,
        "retries": 3,
        "logger": _QuietLogger(),  # errors are reported once, by main()
    }
    if browser:
        opts["cookiesfrombrowser"] = (browser,)

    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(url, download=True)

    entries = info.get("entries") or [info]
    last_dir = None
    for entry in entries:
        if not entry:
            continue
        video_path = Path(ydl.prepare_filename(entry)).with_suffix(".mp4")
        post_dir = video_path.parent
        thumb = post_dir / "video.jpg"
        if thumb.exists():
            thumb.rename(post_dir / "thumbnail.jpg")
        meta = {k: entry.get(k) for k in KEEP_FIELDS if entry.get(k) is not None}
        meta["source_url"] = url
        (post_dir / "info.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False))
        print(f"✓ {post_dir.relative_to(ROOT)}  "
              f"({meta.get('duration', '?')}s, {meta.get('view_count', '?')} views, "
              f"{meta.get('like_count', '?')} likes)")
        last_dir = post_dir
    return last_dir


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("urls", nargs="*", help="Instagram reel/post URLs")
    ap.add_argument("-f", "--file", type=Path, help="text file with one URL per line")
    ap.add_argument("-o", "--out", type=Path, default=DEFAULT_OUT, help=f"output folder (default {DEFAULT_OUT.relative_to(ROOT)})")
    ap.add_argument("-b", "--browser", help="read login cookies from this browser: chrome, safari, firefox, edge, brave")
    args = ap.parse_args()

    urls = list(args.urls)
    if args.file:
        urls += [l.strip() for l in args.file.read_text().splitlines() if l.strip() and not l.startswith("#")]
    if not urls:
        ap.error("give at least one URL or --file")

    args.out.mkdir(parents=True, exist_ok=True)
    failed = []
    for url in urls:
        try:
            download(url, args.out, args.browser)
        except yt_dlp.utils.DownloadError as e:
            msg = str(e).replace("ERROR: ", "")
            print(f"✗ {url}\n  {msg}", file=sys.stderr)
            if not args.browser and any(w in msg.lower() for w in ("login", "rate", "cookies", "empty media")):
                print("  hint: retry with --browser chrome to use your logged-in session", file=sys.stderr)
            failed.append(url)

    print(f"\n{len(urls) - len(failed)}/{len(urls)} downloaded to {args.out}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
