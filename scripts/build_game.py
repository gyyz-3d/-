"""Build the offline game with a self-contained React interface."""
from base64 import b64encode
from pathlib import Path
import hashlib
import json
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src/game"
ASSETS = SRC / "assets"
OUTPUT = ROOT / "dist/index.html"
# These files share one classic script scope. Preserve execution order.
SCRIPTS = ("engine", "resources", "renderer", "audio", "map", "ui", "tour", "main")


def inject(template, marker, content):
    if template.count(marker) != 1:
        raise ValueError(f"Expected one {marker!r} placeholder")
    return template.replace(marker, content, 1)


def pack_assets():
    seen = set()
    for name in (SRC / "assets.txt").read_text(encoding="utf-8").splitlines():
        path = ASSETS / name
        if not re.fullmatch(r"[a-z]+/[A-Za-z0-9_-]+\.[a-z0-9]+", name) or path.stem in seen:
            raise ValueError(f"Invalid or duplicate resource: {name}")
        seen.add(path.stem)
        data = path.read_bytes()
        if not data or data.startswith(b"version https://git-lfs.github.com/spec/"):
            raise ValueError(f"Missing asset content: {name}")
        yield (b'<script type="application/octet-stream" id="bin-' +
               path.stem.encode() + b'">' + b64encode(data) + b'</script>')


def frontend():
    project = ROOT / "frontend"
    subprocess.run(["deno", "task", "build"], cwd=project, check=True)
    out = project / "out"
    page = (out / "index.html").read_bytes()
    # Keep the pre-rendered canvas and HUD. The Next router is never shipped.
    shell, = re.findall(rb'<article id="game-shell">.*?</article>', page, re.S)
    styles = re.findall(rb'<link rel="stylesheet" href="/(_next/static/[^"]+\.css)"', page)
    css = b"\n".join((out / name.decode()).read_bytes() for name in styles)
    if not css or b"url(" in css or b"<script" in shell or b"/_next/" in shell:
        raise ValueError("Game UI must be self contained")
    return shell, css, (out / "panels.js").read_bytes()


def build():
    shell, theme, panels = frontend()
    html = (SRC / "index.html").read_bytes()
    html = inject(html, b"{{SHELL}}", shell)
    version = re.search(rb'<meta name="game-build" content="([0-9]+)">', html)[1].decode()
    css = theme + b"\n" + inject((SRC / "style.css").read_bytes(), b"{{HILLS}}",
                 b64encode((ASSETS / "images/hills.webp").read_bytes()))
    js = b"'use strict';\n" + panels + b"\n" + b"".join((SRC / f"js/{name}.js").read_bytes() for name in SCRIPTS)
    catalog = json.loads((SRC / "tour-v1.json").read_text(encoding="utf-8"))
    ids = [entry["id"] for entry in catalog["landmarks"]]
    if catalog["version"] != 1 or len(ids) != len(set(ids)) or not all(
            re.fullmatch(r"[a-z][a-z0-9-]*", key) for key in ids):
        raise ValueError("Invalid tour catalog")
    js = inject(js, b"/*TOUR_STOPS*/", json.dumps(catalog["landmarks"]).encode())
    if b"</script" in js.lower() or b"</style" in css.lower():
        raise ValueError("Unexpected inline closing tag")
    html = inject(html, b"{{CSS}}", css)
    html = inject(html, b"{{JS}}", js)
    html = inject(html, b"{{ASSETS}}", b"\n".join(pack_assets()))
    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_bytes(html)
    support = {"version": catalog["version"], "landmarks": ids,
               "bytes": len(html), "sha256": hashlib.sha256(html).hexdigest()}
    (OUTPUT.parent / "game-support.json").write_text(
        json.dumps(support, indent=2) + "\n", encoding="utf-8")
    print(f"Build {version}  {hashlib.sha256(html).hexdigest()}  {OUTPUT}")


if __name__ == "__main__":
    build()
