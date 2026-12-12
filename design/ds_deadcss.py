#!/usr/bin/env python3
"""Report CSS class and id selectors that nothing in the live page references.

Conservative on purpose: a bare whole-word match anywhere in the HTML or JS
counts as used, so this over-reports usage and never invents a deletion.
"""
import re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
css_files = sorted((ROOT / "css").glob("*.css"))
src = "\n".join(p.read_text() for p in
                [ROOT / "index.html"] + sorted((ROOT / "js").glob("*.js")))

names = {}
for f in css_files:
    text = f.read_text()
    for n, line in enumerate(text.split("\n"), 1):
        for kind, name in re.findall(r"([.#])([a-zA-Z][a-zA-Z0-9_-]*)", line.split("{")[0]
                                     if "{" in line else ""):
            names.setdefault((kind, name), []).append(f"{f.name}:{n}")

unused = []
for (kind, name), where in sorted(names.items()):
    if re.search(r"(?<![\w-])" + re.escape(name) + r"(?![\w-])", src):
        continue
    unused.append((kind + name, where))

for sel, where in unused:
    print(f"{sel:24} {', '.join(where[:4])}")
print(f"\n{len(unused)} unreferenced selectors of {len(names)}")
sys.exit(0)
