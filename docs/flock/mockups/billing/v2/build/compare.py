"""Builds the side-by-side comparison page for app billing mockups (backlog 1.21 and 1.22).
Run: python3 compare.py <repo root> <artifact dir>
Writes docs/flock/mockups/billing/compare-app-billing.html (full document) and
<artifact dir>/index.html (body only, for the Artifact skeleton), and copies
every framed screen into <artifact dir> at the same relative paths."""
import html as H, pathlib, re, shutil, sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from compare_data import SECTIONS, TITLE, INTRO  # noqa: E402

ROOT = pathlib.Path(sys.argv[1])
ART = pathlib.Path(sys.argv[2])
BILL = ROOT / "docs/flock/mockups/billing"
SCALE = 0.62


def path_of(name):
    """Approved originals live beside this page; new screens in v2/."""
    if (BILL / f"{name}.dc.html").exists() and not name.startswith("Original-"):
        return f"{name}.dc.html"
    return f"v2/{name}.html"


def height_of(rel):
    m = re.search(r'height: (\d+)px', (BILL / rel).read_text())
    return int(m.group(1)) if m else 844


def frame(f):
    rel = path_of(f["screen"])
    h = height_of(rel)
    tag = {"approved": "Approved", "changed": "Changed", "new": "New", "same": "Unchanged"}[f["kind"]]
    return f"""
      <figure class="shot {f['kind']}">
        <figcaption><span class="tag">{tag}</span><span class="where">{H.escape(f['label'])}</span></figcaption>
        <div class="viewport" style="width:{round(390*SCALE)}px;height:{round(h*SCALE)}px">
          <iframe src="{rel}" title="{H.escape(f['label'])}" loading="lazy" style="width:390px;height:{h}px;transform:scale({SCALE})"></iframe>
        </div>
        <a class="open" href="{rel}" target="_blank" rel="noopener">Open full size</a>
      </figure>"""


def section(s):
    rows = []
    for r in s["rows"]:
        notes = "".join(f"<li>{n}</li>" for n in r.get("notes", []))
        rows.append(f"""
    <div class="row">
      <h3>{r['title']}</h3>
      {f'<ul class="notes">{notes}</ul>' if notes else ''}
      <div class="strip">{''.join(frame(f) for f in r['frames'])}
      </div>
    </div>""")
    body = s.get("body", "")
    return f"""
  <section class="part" id="{s['id']}">
    <h2>{s['title']}</h2>
    {body}
    {''.join(rows)}
  </section>"""


STYLE = """
:root{--bg:#f1f5f0;--card:#ffffff;--ink:#1a3d2e;--muted:#4f5f56;--line:#d6e2d8;--accent:#f2b33d;--leaf:#2d6a4f;--pale:#cdeab0;
--display:'Newsreader',Georgia,serif;--text:'DM Sans',system-ui,sans-serif}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--bg:#0f1f18;--card:#16291f;--ink:#e6f0e8;--muted:#a9bdb0;--line:#2b4537;--accent:#f2b33d;--leaf:#9bcab8;--pale:#2d6a4f;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#0f1f18;--card:#16291f;--ink:#e6f0e8;--muted:#a9bdb0;--line:#2b4537;--accent:#f2b33d;--leaf:#9bcab8;--pale:#2d6a4f;color-scheme:dark}
body{background:var(--bg);color:var(--ink);font-family:var(--text);font-size:15px;line-height:1.55;margin:0}
.wrap{max-width:1180px;margin:0 auto;padding-block:32px 64px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
h1{font-family:var(--display);font-size:clamp(30px,5vw,44px);line-height:1.08;margin:0 0 10px;text-wrap:balance}
h2{font-family:var(--display);font-size:28px;margin:0 0 8px;text-wrap:balance}
h3{font-size:16px;margin:0 0 6px}
p,li{max-width:72ch}
.lede{color:var(--muted);font-size:16px}
nav.toc{display:flex;flex-wrap:wrap;gap:8px;margin:18px 0 8px}
nav.toc a{padding:6px 12px;border-radius:999px;background:var(--card);border:1px solid var(--line);color:var(--ink);text-decoration:none;font-size:14px}
nav.toc a:focus-visible,a.open:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.part{margin-top:44px;padding-top:28px;border-top:2px solid var(--line)}
.row{margin-top:26px}
.notes{margin:4px 0 12px;padding-left:20px;color:var(--muted)}
.strip{display:flex;gap:18px;overflow-x:auto;padding-bottom:10px;align-items:flex-start}
.shot{margin:0;flex-shrink:0;display:flex;flex-direction:column;gap:8px}
.shot figcaption{display:flex;flex-direction:column;gap:3px;max-width:242px}
.tag{align-self:flex-start;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:2px 8px;border-radius:999px;background:var(--line);color:var(--ink)}
.changed .tag,.new .tag{background:var(--accent);color:#1a3d2e}
.where{font-size:13px;color:var(--muted);line-height:1.35}
.viewport{overflow:hidden;border-radius:18px;border:1px solid var(--line);background:#1a3d2e}
.viewport iframe{border:0;transform-origin:0 0;display:block}
.approved .viewport{opacity:.92}
a.open{font-size:13px;color:var(--leaf)}
.table-wrap{overflow-x:auto;margin:12px 0}
table{border-collapse:collapse;min-width:720px;background:var(--card);border-radius:12px;overflow:hidden}
th,td{border-top:1px solid var(--line);padding:10px 12px;text-align:left;vertical-align:top;font-size:14px}
th{background:var(--pale);font-size:13px}
.ok{color:var(--leaf);font-weight:700}
.no{color:#b5541a;font-weight:700}
.cal{display:inline-block;padding:1px 8px;border-radius:999px;background:var(--accent);color:#1a3d2e;font-weight:700;font-size:12px}
@media (prefers-reduced-motion: reduce){*{scroll-behavior:auto}}
"""


def page():
    toc = "".join(f'<a href="#{s["id"]}">{s["short"]}</a>' for s in SECTIONS)
    return f"""<title>{TITLE}</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Newsreader:opsz,wght@6..72,700&display=swap">
<style>{STYLE}</style>
<div class="wrap">
  <header>
    <h1>{TITLE}</h1>
    {INTRO}
    <nav class="toc" aria-label="Sections">{toc}</nav>
  </header>
  {''.join(section(s) for s in SECTIONS)}
</div>
"""


body = page()
(BILL / "compare-app-billing.html").write_text(
    '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'
    + body.replace("<div class=\"wrap\">", "</head>\n<body>\n<div class=\"wrap\">", 1) + "</body>\n</html>\n")
ART.mkdir(parents=True, exist_ok=True)
(ART / "index.html").write_text(body)
used = set(re.findall(r'src="([^"]+\.html)"', body))
for rel in used:
    dst = ART / rel
    dst.parent.mkdir(parents=True, exist_ok=True)
    text = (BILL / rel).read_text()
    if rel.endswith(".dc.html"):
        text = text.replace('<script src="./support.js"></script>\n', "")
        text = re.sub(r'<script type="text/x-dc".*?</script>\n', "", text, flags=re.S)
    dst.write_text(text)
print("compare page with", len(used), "frames")
