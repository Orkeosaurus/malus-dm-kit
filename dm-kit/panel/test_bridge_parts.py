"""bridge.py and its parts (bridge_*.py) fit together (2026-12, brief project-files/briefs/split-bridge-and-fight.md).
What these stop would not show until the line runs at the table: a bridge name written without its `B.`, a `B.` name
that is not there, a method in two parts (Python takes one and says nothing), a second bridge in one process."""
import ast, builtins, dis, glob, os, re, subprocess, sys, types, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bridge as B  # noqa: E402

PARTS = sorted(os.path.basename(p)[:-3] for p in glob.glob(os.path.join(HERE, "bridge_*.py")))


def tree(name):
    with open(os.path.join(HERE, name + ".py"), encoding="utf-8") as f:
        return ast.parse(f.read())


def bare_names(code):
    """Every global the functions of a file read or write: (where, name). No instruction's own line: the PC's Python is
    3.10, which has none to give."""
    for i in dis.get_instructions(code):
        if i.opname in ("LOAD_GLOBAL", "STORE_GLOBAL"):
            yield f"{code.co_name} (from line {code.co_firstlineno})", i.argval
    for c in code.co_consts:
        if isinstance(c, types.CodeType):
            yield from bare_names(c)


class TheParts(unittest.TestCase):
    def test_bridge_py_takes_in_every_part(self):
        for p in PARTS:
            self.assertIn(p, sys.modules, f"bridge.py does not import {p}.py")
            self.assertIs(sys.modules[p].B, B)

    def test_nobody_else_imports_a_part(self):
        for f in glob.glob(os.path.join(HERE, "*.py")):
            if os.path.basename(f) == "bridge.py":
                continue
            with open(f, encoding="utf-8") as src:
                found = re.search(r"^\s*(?:import|from)\s+(%s)\b" % "|".join(PARTS), src.read(), re.M)
            self.assertIsNone(found, f"{os.path.basename(f)} imports {found and found[1]}: import bridge")

    def test_every_bridge_name_a_part_uses_is_there(self):
        for p in PARTS:
            for n in ast.walk(tree(p)):
                if isinstance(n, ast.Attribute) and isinstance(n.value, ast.Name) and n.value.id == "B":
                    self.assertTrue(hasattr(B, n.attr), f"{p}.py line {n.lineno}: bridge.py has no {n.attr} (is it on the "
                                    "part's import line above class DM?)")

    def test_a_part_writes_no_bridge_name_without_its_B(self):
        for p in PARTS:
            t, here = tree(p), sys.modules[p]
            made = {n.name for n in t.body if isinstance(n, (ast.FunctionDef, ast.ClassDef))}
            made |= {x.id for n in t.body if isinstance(n, ast.Assign) for y in n.targets for x in ast.walk(y) if isinstance(x, ast.Name)}
            for where, name in bare_names(compile(t, p + ".py", "exec")):
                self.assertNotIn(name, made, f"{p}.py, {where}: write B.{name}, or a test's stand-in never reaches it")
                self.assertTrue(hasattr(here, name) or hasattr(builtins, name), f"{p}.py, {where}: {name} is not there "
                                f"(a name of bridge.py is B.{name}; a module needs its import)")

    def test_the_dm_is_made_of_every_part_and_no_method_is_there_twice(self):
        seen = {}
        for name in ["bridge"] + PARTS:
            for c in tree(name).body:
                if not isinstance(c, ast.ClassDef) or not (c.name == "DM" or c.name.endswith("Part")):
                    continue
                self.assertTrue(c.name == "DM" or getattr(B, c.name, None) in B.DM.__bases__, f"DM is not made of {c.name}")
                for m in c.body:
                    if isinstance(m, ast.FunctionDef):
                        self.assertNotIn(m.name, seen, f"{m.name} is in {c.name} and {seen.get(m.name)}")
                        seen[m.name] = c.name

    def test_the_running_bridge_is_one_bridge(self):
        """`python bridge.py`, stopped where it opens its port: the parts hold the same module, not a second copy."""
        code = ("import http.server, os, runpy, sys\n"
                "def port(*a):\n"
                "    m = sys.modules\n"
                "    parts = [n for n in m if n.startswith('bridge_')]\n"
                "    print(len(parts), all(m[n].B is m['__main__'] for n in parts), flush=True)\n"
                "    os._exit(0)\n"
                "http.server.ThreadingHTTPServer = port\n"
                "runpy.run_path(%r, run_name='__main__')\n") % os.path.join(HERE, "bridge.py")
        out = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, timeout=60, cwd=HERE)
        self.assertEqual(out.stdout.split(), [str(len(PARTS)), "True"], out.stderr)


if __name__ == "__main__":
    unittest.main()
