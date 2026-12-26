"""Build both pages and check the inline scripts and asset payloads."""
import re
import subprocess
import sys
import zlib

import build_game
import build_viewer


def release_notes(tag):
    changelog = (build_game.ROOT / "CHANGELOG.md").read_text(encoding="utf-8")
    sections = re.split(r"^## ", changelog, flags=re.MULTILINE)
    if len(sections) < 2:
        raise ValueError("Missing release section in CHANGELOG.md")
    version, _, notes = sections[1].partition("\n")
    if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version) or not notes.strip():
        raise ValueError("Expected a version and release notes in CHANGELOG.md")
    if tag != f"v{version}":
        raise ValueError(f"Expected tag v{version}, got {tag}")
    return notes.strip() + "\n"


notes = release_notes(*sys.argv[1:]) if sys.argv[1:] else None
build_game.build()
build_viewer.build()
for output in (build_game.OUTPUT, build_viewer.OUTPUT):
    html = output.read_bytes()
    if not html.rstrip().endswith(b"</html>") or re.search(rb"\{\{[A-Z]+\}\}", html):
        raise ValueError(f"Incomplete template: {output}")
    script, = re.findall(rb"<script>(.*?)</script>", html, re.S)
    subprocess.run(["node", "--check"], input=script, check=True)

assets = build_game.ASSETS
for path in (assets / "data").glob("*.zlib"):
    zlib.decompress(path.read_bytes())
subprocess.run(["node", "-e", "new WebAssembly.Module(require('fs').readFileSync(process.argv[1]))",
                str(assets / "engine/engine.wasm")], check=True)

subprocess.run(["node", str(build_game.ROOT / "scripts/check_tour.cjs")], check=True)

if notes:
    (build_game.ROOT / "dist/release-notes.md").write_text(notes, encoding="utf-8")
