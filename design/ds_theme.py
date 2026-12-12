#!/usr/bin/env python3
"""Generate css/tokens.css from design/DESIGN.md.

Run after editing DESIGN.md. Adding a token means editing DESIGN.md and
running this; it never means hand-editing tokens.css.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ds_common as ds  # noqa: E402


def main() -> int:
    css = ds.render(ds.load())
    check = "--check" in sys.argv
    current = ds.TOKENS.read_text() if ds.TOKENS.exists() else None
    if current == css:
        print(f"{ds.TOKENS.relative_to(ds.ROOT)} is up to date")
        return 0
    if check:
        print(f"{ds.TOKENS.relative_to(ds.ROOT)} is stale -- run python3 design/ds_theme.py",
              file=sys.stderr)
        return 1
    ds.TOKENS.write_text(css)
    print(f"wrote {ds.TOKENS.relative_to(ds.ROOT)} "
          f"({len(ds.render_pairs(ds.load()))} tokens)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
