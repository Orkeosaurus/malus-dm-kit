"""Proof that the split of bridge.py changed no code (brief project-files/briefs/split-bridge-and-fight.md, Build 1).

  git show <the commit before the split>:dm-kit/panel/bridge.py > /tmp/old-bridge.py
  python3 project-files/briefs/split-bridge-and-fight/same_code.py /tmp/old-bridge.py

Compares every function, method and setting of the old file, as a syntax tree, with the one now in bridge.py or a part,
once the `B.` of the bridge's own names and the `global` lines are taken off; and every comment, word for word.
"""
import ast
import collections
import glob
import io
import os
import sys
import tokenize

PANEL = os.path.join("dm-kit", "panel")


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


class Plain(ast.NodeTransformer):
    """B.name -> name, for the names the old file had; `global` lines out."""
    def __init__(self, tops):
        self.tops = tops

    def visit_Attribute(self, n):
        self.generic_visit(n)
        mine = isinstance(n.value, ast.Name) and n.value.id == "B" and n.attr in self.tops
        return ast.Name(n.attr, n.ctx) if mine else n

    def visit_Global(self, n):
        return None


def pieces(trees, tops):
    """name -> its syntax tree as text, over all the files; DM's part classes count as DM."""
    dm = next(n for t in trees for n in t.body if isinstance(n, ast.ClassDef) and n.name == "DM")
    parts = {b.id for b in dm.bases}
    out = {}

    def put(key, node):
        if key in out:
            sys.exit(f"FAIL {key} is there twice")
        out[key] = ast.dump(Plain(tops).visit(node))
    for t in trees:
        for n in t.body:
            if isinstance(n, ast.ClassDef):
                name = "DM" if n.name in parts else n.name
                if name != "DM":
                    put(f"class {name}", ast.Expr(ast.List(n.bases)))
                for m in n.body[1:] if n.name in parts else n.body:              # a part class opens with its docstring
                    put(f"{name}.{m.name}" if isinstance(m, ast.FunctionDef) else f"{name}: {ast.unparse(m)[:60]}", m)
            elif isinstance(n, ast.FunctionDef):
                put(n.name, n)
            elif isinstance(n, ast.Assign):
                put(" ".join(ast.unparse(Plain(tops).visit(x)) for x in n.targets), n)
    return out


def comments(texts):
    return collections.Counter(t.string for s in texts for t in tokenize.generate_tokens(io.StringIO(s).readline)
                               if t.type == tokenize.COMMENT)


old_text = read(sys.argv[1])
new_text = [read(p) for p in sorted(glob.glob(os.path.join(PANEL, "bridge.py")) + glob.glob(os.path.join(PANEL, "bridge_*.py")))]
top = {x.id if isinstance(x, ast.Name) else x.name for n in ast.parse(old_text).body
       for x in ([n] if isinstance(n, (ast.FunctionDef, ast.ClassDef)) else ast.walk(n) if isinstance(n, ast.Assign) else [])
       if isinstance(x, (ast.FunctionDef, ast.ClassDef)) or isinstance(x, ast.Name) and isinstance(x.ctx, ast.Store)}
old, new = pieces([ast.parse(old_text)], top), pieces([ast.parse(t) for t in new_text], top)
wrong = [f"missing {k}" for k in old if k not in new] + [f"changed {k}" for k in old if k in new and old[k] != new[k]]
wrong += [f"new {k}" for k in new if k not in old and k != "sys.modules['bridge']"]
wrong += [f"comment gone: {c}" for c in (comments([old_text]) - comments(new_text))]
print("\n".join(wrong) if wrong else f"PASS {len(old)} functions, methods and settings, the same code; every comment kept")
sys.exit(1 if wrong else 0)
