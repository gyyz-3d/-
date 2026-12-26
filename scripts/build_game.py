"""Build the offline game without external dependencies."""
from base64 import b64encode
from pathlib import Path
import hashlib
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src/game"
ASSETS = SRC / "assets"
OUTPUT = ROOT / "dist/index.html"
# These files share one classic script scope. Preserve execution order.
SCRIPTS = ("engine", "resources", "renderer", "audio", "map", "ui", "main")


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


def build():
    html = (SRC / "index.html").read_bytes()
    version = re.search(rb'<meta name="game-build" content="([0-9]+)">', html)[1].decode()
    css = inject((SRC / "style.css").read_bytes(), b"{{HILLS}}",
                 b64encode((ASSETS / "images/hills.webp").read_bytes()))
    js = b"".join((SRC / f"js/{name}.js").read_bytes() for name in SCRIPTS)
    if b"</script" in js.lower() or b"</style" in css.lower():
        raise ValueError("Unexpected inline closing tag")
    html = inject(html, b"{{CSS}}", css)
    html = inject(html, b"{{JS}}", js)
    html = inject(html, b"{{ASSETS}}", b"\n".join(pack_assets()))
    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_bytes(html)
    print(f"Build {version}  {hashlib.sha256(html).hexdigest()}  {OUTPUT}")


if __name__ == "__main__":
    build()
