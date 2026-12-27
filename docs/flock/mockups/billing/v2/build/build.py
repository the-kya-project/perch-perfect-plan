"""Builds the 1.21a billing mockups from the approved originals.

Every changed screen is a copy of its approved original with only wording (and,
where noted, one block) swapped, so the approved design carries over exactly.
Run: python3 build.py <repo root>
"""
import json, re, sys, pathlib

ROOT = pathlib.Path(sys.argv[1])
SRC = ROOT / "docs/flock/mockups/billing"
OUT = SRC / "v2"
OUT.mkdir(exist_ok=True)
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from screens import SCREENS  # noqa: E402
WORDING = {"screens": SCREENS}


def read(name):
    return (SRC / f"{name}.dc.html").read_text()


def static(html, title=None):
    """Drop the design-canvas runtime so the file renders as plain HTML.
    The outer frame grows with its content instead of squeezing it."""
    html = re.sub(r'(<div style="(?:position: relative; )?width: 390px; )height: (\d+)px', r'\1min-height: \2px', html, count=1)
    html = html.replace('<script src="./support.js"></script>\n', "")
    html = re.sub(r'<script type="text/x-dc".*?</script>\n', "", html, flags=re.S)
    if title:
        html = re.sub(r"<title>.*?</title>", f"<title>{title}</title>", html)
    return html


def swap(html, pairs, name):
    for old, new in pairs:
        if old not in html:
            raise SystemExit(f"{name}: text not found: {old[:80]!r}")
        html = html.replace(old, new, 1)
    return html


def write(name, html):
    (OUT / f"{name}.html").write_text(html)


# ---------- the Crew card step, frozen as a static page (Flock yearly picked) ----------
def crew_static(plan="flock-year"):
    html = read("CrewCardStep")
    sel = {"bg": "#1a3d2e", "fg": "#ffffff", "border": "#1a3d2e", "label": "#cdeab0", "sub": "#d6e8dc"}
    off = {"bg": "#ffffff", "fg": "#1a3d2e", "border": "#e3ebe2", "label": "#2d6a4f", "sub": "#5f5e5a"}
    ids = {"fy": "flock-year", "fm": "flock-month", "cy": "crew-year", "cm": "crew-month"}
    for k, pid in ids.items():
        v = sel if pid == plan else off
        for f, val in v.items():
            html = html.replace("{{%s.%s}}" % (k, f), val)
        html = html.replace('checked="{{%s.checked}}"' % k, "checked" if pid == plan else "")
        html = html.replace('onchange="{{%s.pick}}"' % k, "")
    crew = plan.startswith("crew")
    charges = {
        "flock-year": "Your first charge of $300, then once a year.",
        "flock-month": "Your first charge of $30, then every month.",
        "crew-year": "Your first charge of $439.99, then once a year.",
        "crew-month": "Your first charge of $45, then every month.",
    }
    html = html.replace("{{givingPct}}", "25%" if crew else "20%")
    html = html.replace("{{givingLabel}}", "Kya’s Crew gives back more" if crew else "Every membership gives back")
    html = html.replace("{{chargeLine}}", charges[plan])
    html = html.replace("{{buttonText}}", "Join Kya’s Crew · $0 today" if crew else "Add my card · $0 today")
    if crew:
        html = re.sub(r'<sc-if value="\{\{isCrew\}\}"[^>]*>(.*?)</sc-if>', r"\1", html, flags=re.S)
    else:
        html = re.sub(r'<sc-if value="\{\{isCrew\}\}"[^>]*>.*?</sc-if>', "", html, flags=re.S)
    html = re.sub(r'\s[a-zA-Z-]+="\{\{[^}]*\}\}"', "", html)
    if "{{" in html:
        raise SystemExit("crew_static: template left: " + html[html.index("{{"):][:60])
    return static(html)


CREW = crew_static()
write("Original-CrewCardStep", CREW)

# ---------- shared blocks ----------
ALERT = """    <section role="{role}" style="background: {bg}; border: 2px solid {edge}; border-radius: 20px; padding: 20px; display: flex; flex-direction: column; gap: 12px">
      <div style="display: flex; align-items: center; gap: 12px">
        <span style="width: 40px; height: 40px; flex-shrink: 0; border-radius: 999px; background: {edge}; color: #ffffff; display: grid; place-items: center"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{icon}</svg></span>
        <span style="font-size: 17px; font-weight: 700; color: #1a3d2e">{title}</span>
      </div>
      <p style="margin: 0; font-size: 15px; line-height: 1.5; color: {ink}">{body}</p>
{button}{note}    </section>
"""
BTN = """      <button type="button" style="width: 100%; min-height: 52px; border-radius: 999px; border: 2px solid #1a3d2e; background: #f2b33d; color: #1a3d2e; font-family: 'DM Sans', sans-serif; font-size: 16px; font-weight: 700">{label}</button>
"""
NOTE = """      <p style="margin: 0; text-align: center; font-size: 13px; line-height: 1.45; color: #5f5e5a">{text}</p>
"""
ICON_CAL = '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>'
ICON_CLOCK = '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
ICON_PAUSE = '<path d="M9 6v12M15 6v12"/>'

PAST_DUE = static(read("BillingPastDue"))
PD_ALERT = re.search(r'    <section role="alert".*?</section>\n', PAST_DUE, re.S).group(0)
PD_SUMMARY = re.search(r'    <section style="background: #ffffff; border-radius: 20px; padding: 6px 20px">.*?</section>\n', PAST_DUE, re.S).group(0)


DISABLED = """      <button type="button" disabled style="width: 100%; min-height: 52px; border-radius: 999px; border: 2px solid #cfd8ce; background: #e3ebe2; color: #5f5e5a; font-family: 'DM Sans', sans-serif; font-size: 16px; font-weight: 700">{label}</button>
"""
SECOND = """      <button type="button" style="width: 100%; min-height: 52px; border-radius: 999px; border: 2px solid #1a3d2e; background: #ffffff; color: #1a3d2e; font-family: 'DM Sans', sans-serif; font-size: 16px; font-weight: 700">{label}</button>
"""


def alert(kind, title, body, button=None, note=None, disabled=False, second=None):
    styles = {
        "soon": dict(role="status", bg="#ffffff", edge="#2d6a4f", ink="#3d4f45", icon=ICON_CAL),
        "grace": dict(role="alert", bg="#f6e7c4", edge="#854f0b", ink="#854f0b", icon=ICON_CLOCK),
    }[kind]
    btn = (DISABLED if disabled else BTN).format(label=button) if button else ""
    if second:
        btn += SECOND.format(label=second)
    return ALERT.format(title=title, body=body, button=btn,
                        note=NOTE.format(text=note) if note else "", **styles)


def summary(rows):
    out = '    <section style="background: #ffffff; border-radius: 20px; padding: 6px 20px">\n'
    for i, (k, v) in enumerate(rows):
        top = ' style="border-top: 0"' if i == 0 else ""
        out += f'      <div class="sum"{top}><span style="color: #5f5e5a">{k}</span><span style="font-weight: 700">{v}</span></div>\n'
    return out + "    </section>\n"


def membership_page(title, blocks):
    html = swap(PAST_DUE, [(PD_ALERT, "".join(blocks)), (PD_SUMMARY, "")], title)
    return re.sub(r"<title>.*?</title>", f"<title>{title}</title>", html)


# ---------- build every screen listed in wording.json ----------
def build(spec):
    base = spec["base"]
    if base == "crew":
        html = crew_static(spec.get("plan", "flock-year"))
    elif base == "membership-alerts":
        blocks = []
        for b in spec["blocks"]:
            if b["type"] == "alert":
                blocks.append(alert(b["kind"], b["title"], b["body"], b.get("button"), b.get("note"), b.get("disabled", False), b.get("second")))
            elif b["type"] == "summary":
                blocks.append(summary(b["rows"]))
            elif b["type"] == "raw":
                blocks.append(b["html"] + "\n")
        html = membership_page(spec["title"], blocks)
    elif base == "file":
        html = (pathlib.Path(__file__).parent / spec["file"]).read_text()
    else:
        html = static(read(base))
    if spec.get("bottom") is not None:
        html, n = re.subn(r'    <div style="display: flex; flex-direction: column; gap: 10px; margin-top: 6px">.*?\n    </div>\n',
                          spec["bottom"], html, count=1, flags=re.S)
        if not n:
            raise SystemExit(spec["name"] + ": no button block")
    html = swap(html, [tuple(p) for p in spec.get("swap", [])], spec["name"])
    for old, new in spec.get("swap_all", []):
        html = html.replace(old, new)
    if spec.get("append_main_end"):
        i = html.rindex("  </main>")
        html = html[:i] + spec["append_main_end"] + "\n" + html[i:]
    if spec.get("title"):
        html = re.sub(r"<title>.*?</title>", f"<title>{spec['title']}</title>", html)
    write(spec["name"], html)


for spec in WORDING["screens"]:
    build(spec)
print("built", len(WORDING["screens"]), "screens into", OUT)
