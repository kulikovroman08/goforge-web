"""Local educational checker. Execute only your own trusted SQL in this disposable lab."""
import csv
import io
import json
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent
TASKS = {t["id"]: t for t in json.loads((ROOT / "tasks.json").read_text(encoding="utf-8"))}

def run(sql):
    p = subprocess.run(
        ["docker", "compose", "exec", "-T", "db", "psql", "-X", "-q", "--csv", "-t",
         "-v", "ON_ERROR_STOP=1", "-U", "learner", "-d", "goforge"],
        input=sql, text=True, encoding="utf-8", capture_output=True, cwd=ROOT, timeout=20,
    )
    if p.returncode:
        raise RuntimeError(p.stderr.strip() or "psql failed")
    return list(csv.reader(io.StringIO(p.stdout)))

def expected(task):
    return [[str(value) for value in row] for row in task["expected"]]

def check(task, sql):
    actual = run(sql)
    target = expected(task)
    if actual != target:
        print("Expected:", target, "\nActual:", actual)
        return False
    print("PASS:", task["id"])
    return True

def main():
    if sys.argv[1:] == ["--self-test"]:
        for task in TASKS.values():
            if not check(task, task["solution"]):
                return 1
        assert not check(TASKS["filter"], "SELECT id,name FROM users ORDER BY id;")
        print("Reference and negative checks passed.")
        return 0
    if len(sys.argv) != 3 or sys.argv[1] not in TASKS:
        print("Usage: python3 check.py TASK_ID solution.sql | --self-test")
        print("Tasks:", ", ".join(TASKS))
        return 2
    return 0 if check(TASKS[sys.argv[1]], pathlib.Path(sys.argv[2]).read_text(encoding="utf-8")) else 1

if __name__ == "__main__":
    try:
        sys.exit(main())
    except (RuntimeError, OSError, subprocess.TimeoutExpired) as exc:
        print("Error:", exc, file=sys.stderr)
        sys.exit(1)
