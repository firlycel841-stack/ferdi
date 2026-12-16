#!/usr/bin/env python3
"""V9.8 "bangun ulang, bukan template" check: did the story's web/main.js really build ITS OWN environment, characters and
props, or did it copy the demo scene (kit/example/ternyata-demo/main.js = web/main.example3d.js)?

  python3 freshcheck.py [web/main.js] [--demo web/main.example3d.js] [--lib web] [--json]

The demo and the references are STYLE guidance and a technical contract, never a template (SKILL.md 2.1 "Bangun ulang").
Three signals, all measured against the demo file:
  1. CAST_EXAMPLES reused        - the story imports puppet.js' CAST_EXAMPLES and uses one of its entries as a character
                                   (CAST_EXAMPLES are format examples, every story writes its own CAST specs).
  2. demo story text reused      - a string literal that is neither engine vocabulary (every literal found in scene3d.js,
                                   puppet.js, puppet2d.js, motion.js: modes, shot sizes, expressions, surfaces ...) nor a colour,
                                   but is present in the demo (sign texts, names, "KAMAR 3", "JAM MALAM", ...).
  3. demo lines copied           - identical code lines (>= 50 characters after whitespace normalisation) shared with the demo.
Verdict: FAIL when signal 1 is hit, or >= 1 reused story text, or >= 3 identical long lines. Otherwise PASS.
Limits (honest): this catches copy-paste of the demo, not a story whose set merely LOOKS similar - judge that on the
contact sheet. A story that legitimately needs the same word as the demo (e.g. a clock reading) should use the story's own
wording; a false positive is fixed by rewriting the text, never by editing this tool.
Exit code 0 = PASS, 1 = FAIL, 2 = input error.
"""
import argparse, json, os, re, sys

STR = re.compile(r"'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\"")


def strip_comments(src):
    src = re.sub(r"/\*.*?\*/", "", src, flags=re.S)
    return "\n".join(re.sub(r"(^|[^:'\"`])//.*$", r"\1", ln) for ln in src.splitlines())


def literals(src):
    out = set()
    for m in STR.finditer(strip_comments(src)):
        s = (m.group(1) if m.group(1) is not None else m.group(2)).strip()
        out.add(s)
    return out


def is_content(s):
    """story text: enough letters, not a colour/path/identifier-like word"""
    if s.startswith("#") or "/" in s or "." in s and " " not in s and s.lower() == s:
        return False
    letters = re.sub(r"[^A-Za-zÀ-ÿ]", "", s)
    if len(letters) < 4: return False
    return bool(re.search(r"[A-Z]", s) or " " in s or len(letters) >= 7)


def lines(src):
    out = []
    for ln in strip_comments(src).splitlines():
        n = re.sub(r"\s+", " ", ln).strip()
        if len(n) >= 50 and not n.startswith(("import ", "export {")): out.append(n)
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("main", nargs="?", default="web/main.js")
    ap.add_argument("--demo", default=None, help="the demo scene (default: web/main.example3d.js next to main.js)")
    ap.add_argument("--lib", default=None, help="folder with scene3d.js puppet.js puppet2d.js motion.js (default: folder of main.js)")
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args()
    base = os.path.dirname(os.path.abspath(a.main))
    demo = a.demo or os.path.join(base, "main.example3d.js")
    lib = a.lib or base
    if not os.path.isfile(a.main): print(f"ERROR: story file not found: {a.main}"); return 2
    if not os.path.isfile(demo): print(f"ERROR: demo file not found: {demo} (pass --demo)"); return 2
    story, demo_src = open(a.main, encoding="utf-8").read(), open(demo, encoding="utf-8").read()
    if os.path.samefile(a.main, demo): print("ERROR: the story file IS the demo file"); return 2
    vocab, words = set(), set()
    for f in ("scene3d.js", "puppet.js", "puppet2d.js", "motion.js"):
        p = os.path.join(lib, f)
        if os.path.isfile(p):
            t = open(p, encoding="utf-8").read(); vocab |= literals(t); words |= set(re.findall(r"\w+", strip_comments(t)))   # object keys such as EXPR.surprised are vocabulary too
    if not vocab: print(f"ERROR: no engine files found in {lib}"); return 2
    # 1) CAST_EXAMPLES entries used as characters
    alias = set(re.findall(r"CAST_EXAMPLES\s+as\s+(\w+)", story)) | {"CAST_EXAMPLES"}
    cast_hits = sorted({m for al in alias for m in re.findall(rf"\b{al}\s*\.\s*(\w+)", story)} |
                       {m for al in alias for m in re.findall(rf"\b{al}\s*\[\s*['\"](\w+)['\"]\s*\]", story)})
    # 2) demo story text
    reused = sorted(s for s in (literals(story) & literals(demo_src)) if s not in vocab and not (" " not in s and s in words) and is_content(s))
    # 3) identical long lines
    same = sorted(set(lines(story)) & set(lines(demo_src)))
    fail = bool(cast_hits) or len(reused) >= 1 or len(same) >= 3
    res = {"cast_examples_used": cast_hits, "reused_demo_text": reused, "identical_lines": len(same), "pass": not fail}
    if a.json: print(json.dumps(res, ensure_ascii=False, indent=1))
    else:
        print(f"story: {a.main}   demo: {demo}")
        print(f"  CAST_EXAMPLES used as characters : {cast_hits or 'none'}")
        print(f"  demo story text reused           : {reused[:12] or 'none'}" + (f" (+{len(reused) - 12} more)" if len(reused) > 12 else ""))
        print(f"  identical code lines (>= 50 ch)  : {len(same)}" + ("" if not same else "  e.g. " + same[0][:90]))
        print("RESULT: " + ("PASS - the scene is built for this story (still judge the contact sheet: no look-alike of the demo or a reference)" if not fail
                            else "FAIL - copied from the demo/CAST_EXAMPLES: rebuild environment, characters and props from THIS story's script"))
    return 1 if fail else 0


if __name__ == "__main__":
    sys.exit(main())
