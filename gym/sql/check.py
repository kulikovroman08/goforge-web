"""Local educational checker. Run only your own trusted SQL in the disposable lab."""
import csv
import io
import json
import pathlib
import subprocess
import sys
import uuid

ROOT = pathlib.Path(__file__).resolve().parent
TASKS = {t["id"]: t for t in json.loads((ROOT / "tasks.json").read_text(encoding="utf-8"))}
SEED = (ROOT / "seed.sql").read_text(encoding="utf-8").split("CREATE ROLE learner")[0]

def run(sql, db="goforge", user="learner"):
    p = subprocess.run(
        ["docker", "compose", "exec", "-T", "db", "psql", "-X", "-q", "--csv", "-t",
         "-v", "ON_ERROR_STOP=1", "-U", user, "-d", db],
        input=sql, text=True, encoding="utf-8", capture_output=True, cwd=ROOT, timeout=20,
    )
    if p.returncode:
        raise RuntimeError(p.stderr.strip() or "psql failed")
    return list(csv.reader(io.StringIO(p.stdout)))

def write_result(task, sql):
    # Each attempt uses a new disposable database, so COMMIT and ROLLBACK
    # can be studied without modifying the read-only exercises or prior attempts.
    db = "lab_" + uuid.uuid4().hex
    run("CREATE DATABASE " + db, user="trainer")
    try:
        run(SEED, db, "trainer")
        run("GRANT CONNECT ON DATABASE "+db+" TO learner; GRANT USAGE ON SCHEMA public TO learner; GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO learner;", db, "trainer")
        run("SET default_transaction_read_only = off;\n" + sql, db, "learner")
        return run(task["verify"], db, "trainer")
    finally:
        run("DROP DATABASE " + db + " WITH (FORCE)", user="trainer")

def expected(task):
    return [[str(value) for value in row] for row in task["expected"]]

def check(task, sql):
    actual = write_result(task, sql) if task.get("mode") == "write" else run(sql)
    target = expected(task)
    if actual != target:
        print("Expected:", target, "\nActual:", actual)
        return False
    print("PASS:", task["id"])
    return True

def main():
    if sys.argv[1:] == ["--self-test"]:
        for task in TASKS.values():
            if task.get("mode") == "experiment":
                continue
            if not check(task, task["solution"]):
                return 1
            if "negative" in task and check(task, task["negative"]):
                raise AssertionError("Negative example accepted: " + task["id"])
        assert not check(TASKS["filter"], "SELECT id,name FROM users ORDER BY id;")
        from experiments import experiment
        for task in TASKS.values():
            if task.get("mode") == "experiment":
                experiment(task["id"])
        print("Reference, negative and experiment checks passed.")
        return 0
    if len(sys.argv) != 3 or sys.argv[1] not in TASKS:
        print("Usage: python3 check.py TASK_ID solution.sql | --self-test")
        print("Tasks:", ", ".join(TASKS))
        return 2
    if TASKS[sys.argv[1]].get("mode") == "experiment":
        print("Use python3 experiments.py " + sys.argv[1])
        return 2
    return 0 if check(TASKS[sys.argv[1]], pathlib.Path(sys.argv[2]).read_text(encoding="utf-8")) else 1

if __name__ == "__main__":
    try:
        sys.exit(main())
    except (RuntimeError, OSError, subprocess.TimeoutExpired) as exc:
        print("Error:", exc, file=sys.stderr)
        sys.exit(1)
