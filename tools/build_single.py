#!/usr/bin/env python3
"""Bundle the app into one self-contained dist/index.html (no external files)."""
import base64
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
ORDER = ["biquad.js", "protocol.js", "presets.js", "chart.js", "audioTest.js", "app.js"]


def strip_module(src: str) -> str:
    # remove multi-line and single-line import statements
    src = re.sub(r"^import\s[\s\S]*?from\s+['\"][^'\"]+['\"];\s*$", "", src, flags=re.M)
    src = re.sub(r"^export\s+(?=(const|let|function|class|async)\b)", "", src, flags=re.M)
    return src


def main():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "styles.css").read_text(encoding="utf-8")
    js = "\n\n".join(
        f"/* ===== {name} ===== */\n" + strip_module((ROOT / "js" / name).read_text(encoding="utf-8"))
        for name in ORDER
    )
    icon_b64 = base64.b64encode((ROOT / "assets" / "icon.svg").read_bytes()).decode()
    icon_uri = f"data:image/svg+xml;base64,{icon_b64}"
    dark_b64 = base64.b64encode((ROOT / "assets" / "tp35pro-dark.jpg").read_bytes()).decode()
    light_b64 = base64.b64encode((ROOT / "assets" / "tp35pro-light.jpg").read_bytes()).decode()

    html = html.replace('<link rel="stylesheet" href="styles.css" />', f"<style>\n{css}\n</style>")
    html = html.replace('<link rel="manifest" href="manifest.json" />\n', "")
    html = html.replace('href="assets/icon.svg"', f'href="{icon_uri}"')
    html = html.replace('src="assets/icon.svg"', f'src="{icon_uri}"')
    html = html.replace('src="assets/tp35pro-dark.jpg"', f'src="data:image/jpeg;base64,{dark_b64}"')
    html = html.replace('src="assets/tp35pro-light.jpg"', f'src="data:image/jpeg;base64,{light_b64}"')
    html = html.replace(
        '<script type="module" src="js/app.js"></script>',
        f'<script type="module">\n{js}\n</script>',
    )
    assert "assets/" not in html and 'src="js/' not in html and "styles.css" not in html

    out = ROOT / "dist" / "index.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(html, encoding="utf-8")
    (ROOT / "dist" / "bundle_check.mjs").write_text(js, encoding="utf-8")
    print(f"Wrote {out} ({out.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
