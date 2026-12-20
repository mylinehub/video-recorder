#!/usr/bin/env python3
"""Local studio server for MyMathGuide Presenter + FFmpeg compression pipeline."""

import http.server
import json
import mimetypes
import os
import re
import shutil
import socketserver
import subprocess
import sys
import threading
import time
import urllib.parse
import urllib.request
import uuid

STUDIO_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(STUDIO_DIR)
RECORDINGS_DIR = os.path.join(ROOT_DIR, "recordings")
ASSETS_DIR = os.path.join(STUDIO_DIR, "assets")
IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif"}
SKIP_DIRS = {"studio", "PPT_training", "recordings", "__pycache__", ".git"}

os.makedirs(RECORDINGS_DIR, exist_ok=True)
os.makedirs(ASSETS_DIR, exist_ok=True)

JOBS = {}
JOBS_LOCK = threading.Lock()


def discover_decks():
    """Find all subfolders in ROOT_DIR that contain at least one image."""
    decks = []
    if not os.path.isdir(ROOT_DIR):
        return decks
    for name in sorted(os.listdir(ROOT_DIR)):
        if name.startswith(".") or name in SKIP_DIRS:
            continue
        full = os.path.join(ROOT_DIR, name)
        if not os.path.isdir(full):
            continue
        imgs = [
            f for f in sorted(os.listdir(full))
            if os.path.splitext(f)[1].lower() in IMAGE_EXTS and not f.startswith(".")
        ]
        if imgs:
            decks.append({"name": name, "count": len(imgs)})
    return decks


def check_ffmpeg():
    """Verify ffmpeg binary is available and executable."""
    path = shutil.which("ffmpeg")
    if not path:
        return False, "FFmpeg not found in PATH. Install with: brew install ffmpeg"
    try:
        res = subprocess.run([path, "-version"], capture_output=True, text=True, timeout=5)
        first_line = (res.stdout or "").splitlines()[0] if res.stdout else "ffmpeg available"
        return True, first_line
    except Exception as exc:
        return False, f"FFmpeg check failed: {exc}"


def check_writable(directory):
    """Verify directory exists and is writable."""
    try:
        os.makedirs(directory, exist_ok=True)
        probe = os.path.join(directory, ".write_test")
        with open(probe, "w") as f:
            f.write("ok")
        os.remove(probe)
        return True, directory
    except Exception as exc:
        return False, str(exc)


def ensure_logo():
    """Return local studio/assets/logo.png if present, or cached/fetched logo with SVG fallback."""
    local_logo = os.path.join(ASSETS_DIR, "logo.png")
    if os.path.isfile(local_logo) and os.path.getsize(local_logo) > 0:
        return local_logo

    for ext in (".png", ".svg", ".jpg", ".webp", ".ico"):
        cached = os.path.join(ASSETS_DIR, f"logo{ext}")
        if os.path.isfile(cached) and os.path.getsize(cached) > 0:
            return cached

    try:
        req = urllib.request.Request(
            "https://mymathguide.com",
            headers={"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X)"}
        )
        with urllib.request.urlopen(req, timeout=6) as resp:
            html = resp.read().decode("utf-8", errors="ignore")

        candidates = []
        for match in re.findall(r'<img[^>]+src=["\']([^"\']+)["\']', html, re.I):
            if "logo" in match.lower() or "brand" in match.lower():
                candidates.append(match)
        for match in re.findall(r'<link[^>]+rel=["\'][^"\']*icon[^"\']*["\'][^>]+href=["\']([^"\']+)["\']', html, re.I):
            candidates.append(match)

        for url in candidates:
            abs_url = urllib.parse.urljoin("https://mymathguide.com", url)
            try:
                ireq = urllib.request.Request(abs_url, headers={"User-Agent": "Mozilla/5.0"})
                with urllib.request.urlopen(ireq, timeout=6) as iresp:
                    data = iresp.read()
                    if len(data) > 100:
                        ext = os.path.splitext(urllib.parse.urlparse(abs_url).path)[1].lower()
                        if ext not in (".png", ".svg", ".jpg", ".jpeg", ".webp", ".ico"):
                            ext = ".png"
                        out = os.path.join(ASSETS_DIR, f"logo{ext}")
                        with open(out, "wb") as f:
                            f.write(data)
                        return out
            except Exception:
                continue
    except Exception:
        pass

    fallback = os.path.join(ASSETS_DIR, "logo.svg")
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
        '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">'
        '<stop offset="0%" stop-color="#6366f1"/><stop offset="100%" stop-color="#10b981"/>'
        '</linearGradient></defs>'
        '<rect width="64" height="64" rx="14" fill="url(#g)"/>'
        '<text x="32" y="42" text-anchor="middle" font-family="Georgia,serif" '
        'font-size="32" font-weight="bold" fill="#fff">∑</text>'
        '</svg>'
    )
    with open(fallback, "w") as f:
        f.write(svg)
    return fallback


def run_ffmpeg_job(job_id, raw_path, mp4_path):
    """Compress raw webm to YouTube-ready MP4 in a background thread."""
    ffmpeg_bin = shutil.which("ffmpeg")
    try:
        cmd = [
            ffmpeg_bin, "-y",
            "-i", raw_path,
            "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2",
            "-c:v", "libx264",
            "-crf", "21",
            "-preset", "medium",
            "-pix_fmt", "yuv420p",
            "-c:a", "aac",
            "-b:a", "192k",
            "-movflags", "+faststart",
            mp4_path,
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=1800)
        with JOBS_LOCK:
            if res.returncode == 0 and os.path.isfile(mp4_path):
                raw_mb = round(os.path.getsize(raw_path) / (1024 * 1024), 2)
                mp4_mb = round(os.path.getsize(mp4_path) / (1024 * 1024), 2)
                savings = round((1 - (mp4_mb / raw_mb)) * 100, 1) if raw_mb > 0 else 0
                JOBS[job_id].update({
                    "status": "done",
                    "raw_mb": raw_mb,
                    "mp4_mb": mp4_mb,
                    "savings_pct": savings,
                    "mp4_file": os.path.basename(mp4_path),
                    "mp4_path": mp4_path,
                })
            else:
                JOBS[job_id].update({
                    "status": "error",
                    "error": (res.stderr or "FFmpeg failed")[-400:],
                })
    except Exception as exc:
        with JOBS_LOCK:
            JOBS[job_id].update({"status": "error", "error": str(exc)})


def run_ffmpeg_merge_job(job_id, seg_paths, mp4_path):
    """Merge multiple WebM segments (from mid-recording source switches) into one MP4."""
    ffmpeg_bin = shutil.which("ffmpeg")
    try:
        cmd = [ffmpeg_bin, "-y"]
        for p in seg_paths:
            cmd.extend(["-i", p])

        filter_parts = []
        concat_inputs = []
        for i in range(len(seg_paths)):
            filter_parts.append(
                f"[{i}:v]scale=1920:1080:force_original_aspect_ratio=decrease,"
                f"pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,format=yuv420p[v{i}];"
            )
            concat_inputs.append(f"[v{i}][{i}:a]")

        filter_complex = "".join(filter_parts) + "".join(concat_inputs) + f"concat=n={len(seg_paths)}:v=1:a=1[outv][outa]"
        cmd.extend([
            "-filter_complex", filter_complex,
            "-map", "[outv]",
            "-map", "[outa]",
            "-c:v", "libx264",
            "-crf", "21",
            "-preset", "medium",
            "-c:a", "aac",
            "-b:a", "192k",
            "-movflags", "+faststart",
            mp4_path,
        ])
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=1800)
        with JOBS_LOCK:
            if res.returncode == 0 and os.path.isfile(mp4_path):
                raw_bytes = sum(os.path.getsize(p) for p in seg_paths if os.path.isfile(p))
                raw_mb = round(raw_bytes / (1024 * 1024), 2)
                mp4_mb = round(os.path.getsize(mp4_path) / (1024 * 1024), 2)
                savings = round((1 - (mp4_mb / raw_mb)) * 100, 1) if raw_mb > 0 else 0
                JOBS[job_id].update({
                    "status": "done",
                    "raw_mb": raw_mb,
                    "mp4_mb": mp4_mb,
                    "savings_pct": savings,
                    "mp4_file": os.path.basename(mp4_path),
                    "mp4_path": mp4_path,
                })
            else:
                JOBS[job_id].update({
                    "status": "error",
                    "error": (res.stderr or "FFmpeg merge failed")[-400:],
                })
    except Exception as exc:
        with JOBS_LOCK:
            JOBS[job_id].update({"status": "error", "error": str(exc)})


class StudioHandler(http.server.BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        sys.stderr.write(f"[Studio] {fmt % args}\n")

    def send_json(self, code, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def send_file(self, path):
        if not os.path.isfile(path):
            self.send_error(404, "File not found")
            return
        ctype, _ = mimetypes.guess_type(path)
        if not ctype:
            ctype = "application/octet-stream"
        size = os.path.getsize(path)
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(size))
        self.end_headers()
        with open(path, "rb") as f:
            shutil.copyfileobj(f, self.wfile)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)

        if path == "/api/health":
            ff_ok, ff_msg = check_ffmpeg()
            rec_ok, rec_msg = check_writable(RECORDINGS_DIR)
            decks = discover_decks()
            decks_ok = len(decks) > 0
            all_ok = ff_ok and rec_ok and decks_ok
            self.send_json(200, {
                "ok": all_ok,
                "python": sys.version.split()[0],
                "ffmpeg": {"ok": ff_ok, "detail": ff_msg},
                "recordings": {"ok": rec_ok, "detail": rec_msg},
                "decks": {"ok": decks_ok, "count": len(decks), "items": decks},
                "root": ROOT_DIR,
            })
            return

        if path == "/api/decks":
            self.send_json(200, {"decks": discover_decks()})
            return

        if path == "/api/slides":
            folder = (qs.get("folder") or [""])[0]
            safe_folder = os.path.basename(folder)
            target = os.path.join(ROOT_DIR, safe_folder)
            if not safe_folder or not os.path.isdir(target) or safe_folder in SKIP_DIRS:
                self.send_json(404, {"error": f"Image folder '{safe_folder}' not found"})
                return
            files = [
                f for f in sorted(os.listdir(target))
                if os.path.splitext(f)[1].lower() in IMAGE_EXTS and not f.startswith(".")
            ]
            self.send_json(200, {"folder": safe_folder, "slides": files})
            return

        if path == "/api/logo":
            logo_path = ensure_logo()
            self.send_file(logo_path)
            return

        if path == "/api/favicon":
            favicon_path = os.path.join(ASSETS_DIR, "favicon.png")
            if os.path.isfile(favicon_path) and os.path.getsize(favicon_path) > 0:
                self.send_file(favicon_path)
            else:
                self.send_error(404, "Favicon not found")
            return

        if path == "/api/job":
            job_id = (qs.get("id") or [""])[0]
            with JOBS_LOCK:
                job = JOBS.get(job_id)
            if not job:
                self.send_json(404, {"error": "Job not found"})
            else:
                self.send_json(200, job)
            return

        if path.startswith("/deck/"):
            rel = urllib.parse.unquote(path[len("/deck/"):])
            parts = rel.split("/", 1)
            if len(parts) != 2:
                self.send_error(404)
                return
            folder, fname = os.path.basename(parts[0]), os.path.basename(parts[1])
            if folder in SKIP_DIRS:
                self.send_error(403)
                return
            self.send_file(os.path.join(ROOT_DIR, folder, fname))
            return

        if path.startswith("/recordings/"):
            rel = urllib.parse.unquote(path[len("/recordings/"):])
            fname = os.path.basename(rel)
            if not fname or fname != rel:
                self.send_error(403)
                return
            if os.path.splitext(fname)[1].lower() not in {".mp4", ".webm"}:
                self.send_error(404)
                return
            self.send_file(os.path.join(RECORDINGS_DIR, fname))
            return

        if path == "/":
            path = "/index.html"
        rel_static = os.path.normpath(path.lstrip("/"))
        if rel_static.startswith(".."):
            self.send_error(403)
            return
        self.send_file(os.path.join(STUDIO_DIR, rel_static))

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            self.send_json(400, {"error": "Empty upload body"})
            return

        if parsed.path == "/api/upload-segment":
            qs = urllib.parse.parse_qs(parsed.query)
            idx = (qs.get("idx") or ["0"])[0]
            ts = time.strftime("%Y%m%d_%H%M%S")
            seg_name = f"seg_{ts}_{idx}_{uuid.uuid4().hex[:6]}.webm"
            seg_path = os.path.join(RECORDINGS_DIR, seg_name)
            remaining = length
            with open(seg_path, "wb") as out:
                while remaining > 0:
                    chunk = self.rfile.read(min(65536, remaining))
                    if not chunk:
                        break
                    out.write(chunk)
                    remaining -= len(chunk)
            self.send_json(200, {"raw_file": seg_name})
            return

        if parsed.path == "/api/merge-segments":
            body = self.rfile.read(length)
            payload = json.loads(body.decode("utf-8"))
            files = [os.path.basename(f) for f in payload.get("files", []) if f]
            seg_paths = [os.path.join(RECORDINGS_DIR, f) for f in files if os.path.isfile(os.path.join(RECORDINGS_DIR, f))]
            if not seg_paths:
                self.send_json(400, {"error": "No valid segment files found"})
                return
            ts = time.strftime("%Y%m%d_%H%M%S")
            mp4_name = f"recording_{ts}.mp4"
            mp4_path = os.path.join(RECORDINGS_DIR, mp4_name)
            job_id = uuid.uuid4().hex[:10]
            with JOBS_LOCK:
                JOBS[job_id] = {"id": job_id, "status": "converting", "raw_file": files[0]}
            t = threading.Thread(target=run_ffmpeg_merge_job, args=(job_id, seg_paths, mp4_path), daemon=True)
            t.start()
            self.send_json(200, {"job_id": job_id})
            return

        if parsed.path != "/api/upload":
            self.send_error(404)
            return

        ts = time.strftime("%Y%m%d_%H%M%S")
        raw_name = f"recording_{ts}_raw.webm"
        mp4_name = f"recording_{ts}.mp4"
        raw_path = os.path.join(RECORDINGS_DIR, raw_name)
        mp4_path = os.path.join(RECORDINGS_DIR, mp4_name)

        remaining = length
        with open(raw_path, "wb") as out:
            while remaining > 0:
                chunk = self.rfile.read(min(65536, remaining))
                if not chunk:
                    break
                out.write(chunk)
                remaining -= len(chunk)

        job_id = uuid.uuid4().hex[:10]
        with JOBS_LOCK:
            JOBS[job_id] = {"id": job_id, "status": "converting", "raw_file": raw_name}

        t = threading.Thread(target=run_ffmpeg_job, args=(job_id, raw_path, mp4_path), daemon=True)
        t.start()
        self.send_json(200, {"job_id": job_id, "raw_file": raw_name})


class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8000"))
    server = ThreadingHTTPServer(("127.0.0.1", port), StudioHandler)
    print(f"Studio running at http://localhost:{port}")
    print(f"Serving image decks from: {ROOT_DIR}")
    print(f"Saving recordings to:   {RECORDINGS_DIR}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down studio server.")
