#!/usr/bin/env python3
"""Export the engine into the blog. Run from anywhere:
   python work/agent-engine/export_to_blog.py <blog root>     (default: two folders up)
 - css/, js/, vendor/  -> <blog>/public/agent-engine/
 - index.html          -> <blog>/src/pages/engine.astro          (full sheet, /engine/)
 - widget.html         -> <blog>/src/pages/agent-engine-widget.astro  (home widget, used in an iframe)
HTML goes through src/pages because `astro dev` answers 404 for .html files under public/."""
import hashlib
import re
import shutil
import sys
from pathlib import Path

here = Path(__file__).resolve().parent
root = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else here.parent.parent
dest = root / "public" / "agent-engine"
if dest.exists():
    shutil.rmtree(dest)
for d in ("css", "js", "vendor"):
    shutil.copytree(here / d, dest / d)
for png in here.glob("fallback-*.png"):
    shutil.copy2(png, dest / png.name)

# Cache busting: browsers keep ES modules by heuristic, so after an edit a reload could mix new and old files
# (a new widget.js with an old kit.js shows a blank canvas). Every local import and script URL gets ?v=<hash of all js>.
VER = hashlib.sha1(b"".join(f.read_bytes() for f in sorted((dest / "js").rglob("*.js")))).hexdigest()[:8]


def add_version(m):
    return f"{m.group(1)}?v={VER}{m.group(2)}"


for f in (dest / "js").rglob("*.js"):
    t = f.read_text(encoding="utf-8")
    t = re.sub(r"""(from\s+['"]\.{1,2}/[^'"?]+\.js)(['"])""", add_version, t)
    t = re.sub(r"""(import\(`\./mechanisms/\$\{name\}\.js)(`\))""", add_version, t)
    t = re.sub(r"""(import\(['"]\./[^'"?]+\.js)(['"]\))""", add_version, t)
    f.write_text(t, encoding="utf-8")


def page(src, out):
    html = (here / src).read_text(encoding="utf-8")
    html = html.replace('"./vendor/', '"/agent-engine/vendor/')
    html = html.replace('href="css/', 'href="/agent-engine/css/').replace('src="js/', 'src="/agent-engine/js/')
    html = re.sub(r'(src="/agent-engine/js/[^"]+\.js)(")', add_version, html)
    html = html.replace("<script>", "<script is:inline>").replace("<style>", "<style is:inline>").replace('<script type="', '<script is:inline type="')
    # an .astro template that already has its own frontmatter (home.astro) is written as it is
    (root / "src" / "pages" / out).write_text(html if html.startswith("---") else "---\n---\n" + html, encoding="utf-8")


page("index.html", "engine.astro")
page("widget.html", "agent-engine-widget.astro")
# the start screen is part of the blog's home page (src/pages/index.astro): keep its script URL in step with the hash
home = root / "src" / "pages" / "index.astro"
if home.exists():
    t = home.read_text(encoding="utf-8")
    t2 = re.sub(r"(/agent-engine/js/splash-boot\.js)(\?v=[0-9a-f]+)?", lambda m: f"{m.group(1)}?v={VER}", t)
    if t2 != t:
        home.write_text(t2, encoding="utf-8")
print(f"exported to {dest} (v={VER}), src/pages/engine.astro, src/pages/agent-engine-widget.astro")
