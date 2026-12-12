"""Shared reader for design/DESIGN.md.

DESIGN.md is the single source of truth for every value in the page. This
module parses its front matter, resolves the {token.path} references inside
it, and renders site/css/tokens.css. ds_theme.py writes that file;
ds_validate.py renders it in memory and fails when the file on disk differs,
so the two can never drift.

The front matter is a deliberate subset of YAML -- nested maps, scalars and
simple lists -- parsed here so the repo keeps its no-dependency rule (every
other script in the project is stdlib only).
"""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent      # site/
DESIGN = ROOT / "design" / "DESIGN.md"
TOKENS = ROOT / "css" / "tokens.css"

BANNER = ("/* GENERATED FILE -- do not edit.\n"
          "   Source: design/DESIGN.md.  Rebuild: python3 design/ds_theme.py */\n")


# --------------------------------------------------------------------------
# front matter
# --------------------------------------------------------------------------

def split_front_matter(text: str) -> tuple[str, str]:
    if not text.startswith("---\n"):
        raise ValueError("DESIGN.md must open with a --- front matter fence")
    end = text.index("\n---\n", 3)
    return text[4:end + 1], text[end + 5:]


def _scalar(raw: str):
    s = raw.strip()
    if len(s) >= 2 and s[0] == s[-1] and s[0] in "\"'":
        body = s[1:-1]
        return body.replace('\\"', '"').replace("\\'", "'") if s[0] == '"' else body
    return s


def _strip_comment(line: str) -> str:
    """Drop a trailing comment. '#' inside quotes (every hex here is quoted)
    and '#' that opens a line's value are left alone."""
    out, quote = [], None
    for i, ch in enumerate(line):
        if quote:
            if ch == quote and line[i - 1] != "\\":
                quote = None
        elif ch in "\"'":
            quote = ch
        elif ch == "#" and (i == 0 or line[i - 1].isspace()):
            break
        out.append(ch)
    return "".join(out)


def parse_yaml_subset(text: str):
    """Nested maps, scalars, and lists of scalars or inline maps."""
    rows = []
    for n, raw in enumerate(text.split("\n"), 1):
        line = _strip_comment(raw).rstrip()
        if not line.strip():
            continue
        rows.append((len(line) - len(line.lstrip()), line.strip(), n))

    def block(i: int, indent: int):
        """Return (value, next_index) for the block starting at rows[i]."""
        if rows[i][1].startswith("- "):
            items = []
            while i < len(rows) and rows[i][0] == indent and rows[i][1].startswith("- "):
                head = rows[i][1][2:].strip()
                if ":" in head and not head.startswith(("\"", "'")):
                    k, _, v = head.partition(":")
                    item = {k.strip(): _scalar(v)}
                    i += 1
                    while i < len(rows) and rows[i][0] > indent and not rows[i][1].startswith("- "):
                        k2, _, v2 = rows[i][1].partition(":")
                        item[k2.strip()] = _scalar(v2)
                        i += 1
                    items.append(item)
                else:
                    items.append(_scalar(head))
                    i += 1
            return items, i

        out = {}
        while i < len(rows) and rows[i][0] == indent:
            depth, line, ln = rows[i]
            if ":" not in line:
                raise ValueError(f"DESIGN.md line {ln}: expected 'key: value'")
            key, _, val = line.partition(":")
            key = _scalar(key)
            if val.strip():
                out[key] = _scalar(val)
                i += 1
            else:
                if i + 1 >= len(rows) or rows[i + 1][0] <= depth:
                    raise ValueError(f"DESIGN.md line {ln}: '{key}' has no value")
                out[key], i = block(i + 1, rows[i + 1][0])
        return out, i

    if not rows:
        return {}
    value, end = block(0, rows[0][0])
    if end != len(rows):
        raise ValueError(f"DESIGN.md line {rows[end][2]}: inconsistent indentation")
    return value


# --------------------------------------------------------------------------
# references
# --------------------------------------------------------------------------

REF = re.compile(r"\{([a-z0-9_.-]+)(?:\s*/\s*([0-9.]+))?\}", re.I)


def _lookup(doc, path: str):
    node = doc
    for part in path.split("."):
        if not isinstance(node, dict) or part not in node:
            raise KeyError(f"DESIGN.md: no token '{path}'")
        node = node[part]
    if not isinstance(node, str):
        raise KeyError(f"DESIGN.md: '{path}' is a group, not a value")
    return node


def _rgba(hex_color: str, alpha: str) -> str:
    h = hex_color.strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if len(h) != 6:
        raise ValueError(f"DESIGN.md: cannot apply alpha to '{hex_color}'")
    r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
    a = str(float(alpha)).rstrip("0").rstrip(".")
    return f"rgba({r}, {g}, {b}, {a})"


def resolve(doc, value: str, seen=()) -> str:
    """Substitute every {path} and {path / alpha} in `value`, recursively."""
    def sub(m):
        path, alpha = m.group(1), m.group(2)
        if path in seen:
            raise ValueError(f"DESIGN.md: reference cycle at '{path}'")
        target = resolve(doc, _lookup(doc, path), seen + (path,))
        return _rgba(target, alpha) if alpha else target
    return REF.sub(sub, value)


def load(path: Path = DESIGN):
    doc = parse_yaml_subset(split_front_matter(path.read_text())[0])
    for required in ("colors", "families", "typography", "spacing", "rounded",
                     "shadow", "motion", "deprecated"):
        if required not in doc:
            raise ValueError(f"DESIGN.md: missing '{required}'")
    return doc


# --------------------------------------------------------------------------
# flattening + rendering
# --------------------------------------------------------------------------

def flat_colors(doc):
    """(name, value) for every colour, primitives first then roles."""
    prims, roles = [], []
    for key, node in doc["colors"].items():
        if isinstance(node, dict):
            for step, val in node.items():
                prims.append((f"{key}-{step}", resolve(doc, val)))
        else:
            roles.append((key, resolve(doc, node)))
    return prims, roles


def token_names(doc):
    """Every CSS custom property this theme defines, for the validator."""
    return {name for _, pairs in render_sections(doc) for name, _ in pairs}


def render_pairs(doc):
    return [pair for _, pairs in render_sections(doc) for pair in pairs]


def render_sections(doc):
    """[(section label, [(custom-property, value)])] in declaration order."""
    prims, roles = flat_colors(doc)
    type_pairs = []
    for name, spec in doc["typography"].items():
        for prop, suffix in (("fontFamily", "family"), ("fontSize", "size"),
                             ("fontWeight", "weight"), ("lineHeight", "leading"),
                             ("letterSpacing", "tracking")):
            if prop in spec:
                type_pairs.append((f"--text-{name}-{suffix}", resolve(doc, spec[prop])))

    motion_pairs = []
    for name, spec in doc["motion"].items():
        if isinstance(spec, dict):
            motion_pairs.append((f"--motion-{name}-duration", resolve(doc, spec["duration"])))
            motion_pairs.append((f"--motion-{name}-ease", resolve(doc, spec["timingFunction"])))
        else:
            motion_pairs.append((f"--motion-{name}", resolve(doc, spec)))

    return [
        ("primitives: scale names, no meaning. Never used in a rule.",
         [(f"--color-{n}", v) for n, v in prims]),
        ("roles: the job, not the colour. Rules use these.",
         [(f"--color-{n}", v) for n, v in roles]),
        ("families",
         [(f"--font-{n}", resolve(doc, v)) for n, v in doc["families"].items()]),
        ("type: size, weight, leading and tracking move together", type_pairs),
        ("texture: the page's paper stock",
         [(f"--texture-{n}", resolve(doc, v)) for n, v in doc["texture"].items()]),
        ("spacing",
         [(f"--space-{n}", resolve(doc, v)) for n, v in doc["spacing"].items()]),
        ("shape",
         [(f"--radius-{n}", resolve(doc, v)) for n, v in doc["rounded"].items()]),
        ("elevation",
         [(f"--shadow-{n}", resolve(doc, v)) for n, v in doc["shadow"].items()]),
        ("motion", motion_pairs),
        ("deprecated aliases: old names kept working while call sites move",
         [(f"--{n}", resolve(doc, v)) for n, v in doc["deprecated"].items()]),
    ]


def render(doc) -> str:
    sections = render_sections(doc)
    width = max(len(n) for _, pairs in sections for n, _ in pairs) + 2
    lines = [BANNER, ":root {"]
    for label, pairs in sections:
        lines.append(f"\n  /* ---- {label} ---- */")
        for name, value in pairs:
            lines.append(f"  {(name + ':').ljust(width)}{value};")
    lines.append("}\n")
    return "\n".join(lines)
