"""Deterministic PostgreSQL experiments. Only run against the disposable local lab."""
import json
import queue
import subprocess
import sys
import threading
import uuid
from contextlib import contextmanager
from check import ROOT, SEED, run

@contextmanager
def database():
    db = "lab_" + uuid.uuid4().hex
    run("CREATE DATABASE " + db, user="trainer")
    try:
        run(SEED, db, "trainer")
        yield db
    finally:
        run("DROP DATABASE " + db + " WITH (FORCE)", user="trainer")

class Session:
    def __init__(self, db):
        self.p = subprocess.Popen(
            ["docker","compose","exec","-T","db","psql","-X","-q","-A","-t",
             "-v","ON_ERROR_STOP=0","-U","trainer","-d",db],
            cwd=ROOT, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT, text=True, bufsize=1)
        self.lines = queue.Queue()
        def reader():
            for line in self.p.stdout:
                self.lines.put(line.strip())
            self.lines.put(None)
        threading.Thread(target=reader, daemon=True).start()
        self.execute("SET statement_timeout='8s'; SET lock_timeout='0';")
    def execute(self, sql):
        marker = "END_" + uuid.uuid4().hex
        self.p.stdin.write(sql.rstrip().rstrip(";") + ";\n" +
                           r"\echo "+marker+r" :SQLSTATE"+"\n")
        self.p.stdin.flush()
        result = []
        while True:
            line = self.lines.get(timeout=15)
            if line is None:
                raise RuntimeError("psql terminated")
            if line.startswith(marker+" "):
                return line.split()[-1], result
            result.append(line)
    def close(self):
        if self.p.poll() is None:
            try:
                self.p.stdin.write("\\q\n")
                self.p.stdin.flush()
                self.p.wait(timeout=10)
            except (OSError, subprocess.TimeoutExpired):
                self.p.kill()
                self.p.wait()

@contextmanager
def sessions(db):
    a = Session(db)
    try:
        b = Session(db)
        try:
            yield a,b
        finally:
            b.close()
    finally:
        a.close()

def ok(s, sql):
    code, rows = s.execute(sql)
    assert code == "00000", (sql, code, rows)
    return rows

def value(s):
    return int(ok(s,"SELECT balance FROM accounts WHERE id=1")[0])

def plan(db, sql):
    rows = run(sql,db,"trainer")
    return json.loads(rows[0][0])[0]["Plan"]

def indexes(node):
    return ([node["Index Name"]] if "Index Name" in node else []) + [
        name for child in node.get("Plans",[]) for name in indexes(child)]

def experiment(name):
    with database() as db:
        if name in ("btree","composite","explain"):
            if name == "explain":
                p = plan(db,"EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT * FROM orders WHERE user_id=1")
                assert p["Actual Rows"] == 3, p
                print("Estimated:",p["Plan Rows"],"Actual:",p["Actual Rows"])
            else:
                run("CREATE TABLE probe AS SELECT i AS id,i%100 AS tenant FROM generate_series(1,50000) i",db,"trainer")
                index = "probe_id" if name=="btree" else "probe_tenant_id"
                columns = "id" if name=="btree" else "tenant,id"
                run("CREATE INDEX "+index+" ON probe("+columns+"); ANALYZE probe;",db,"trainer")
                where = "id=12345" if name=="btree" else "tenant=7 AND id BETWEEN 1000 AND 2000"
                p = plan(db,"EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT * FROM probe WHERE "+where)
                assert index in indexes(p), p
                print("Indexes:",indexes(p))
        else:
            with sessions(db) as (a,b):
                if name=="mvcc":
                    ok(a,"BEGIN; UPDATE accounts SET balance=80 WHERE id=1")
                    assert value(b)==100
                    ok(a,"COMMIT")
                    assert value(b)==80
                    print("100 -> 80")
                elif name in ("read-committed","repeatable-read"):
                    iso = name.replace("-"," ").upper()
                    ok(b,"BEGIN ISOLATION LEVEL "+iso)
                    assert value(b)==100
                    ok(a,"UPDATE accounts SET balance=80 WHERE id=1")
                    second=value(b)
                    assert second==(80 if name=="read-committed" else 100)
                    ok(b,"COMMIT")
                    print("100 ->",second)
                elif name=="row-lock":
                    ok(a,"BEGIN; SELECT id FROM accounts WHERE id=1 FOR UPDATE")
                    ok(b,"SET lock_timeout='300ms'")
                    code,_=b.execute("UPDATE accounts SET balance=80 WHERE id=1")
                    assert code=="55P03",code
                    ok(a,"ROLLBACK")
                    ok(b,"UPDATE accounts SET balance=80 WHERE id=1")
                    assert value(b)==80
                    print(code)
                elif name=="lost-update":
                    x,y=value(a),value(b)
                    ok(a,"UPDATE accounts SET balance="+str(x-10)+" WHERE id=1")
                    ok(b,"UPDATE accounts SET balance="+str(y-10)+" WHERE id=1")
                    assert value(a)==90
                    ok(a,"UPDATE accounts SET balance=100 WHERE id=1")
                    for s in (a,b):
                        ok(s,"UPDATE accounts SET balance=balance-10 WHERE id=1")
                    assert value(a)==80
                    print("90 / 80")
                elif name=="deadlock":
                    from concurrent.futures import ThreadPoolExecutor
                    ok(a,"BEGIN; UPDATE accounts SET balance=balance WHERE id=1")
                    ok(b,"BEGIN; UPDATE accounts SET balance=balance WHERE id=2")
                    with ThreadPoolExecutor(max_workers=2) as pool:
                        fa=pool.submit(a.execute,"UPDATE accounts SET balance=balance WHERE id=2")
                        fb=pool.submit(b.execute,"UPDATE accounts SET balance=balance WHERE id=1")
                        codes=[fa.result(timeout=20)[0],fb.result(timeout=20)[0]]
                    assert sorted(codes)==["00000","40P01"],codes
                    ok(a,"ROLLBACK")
                    ok(b,"ROLLBACK")
                    print(codes)
                elif name=="serializable":
                    for s in (a,b):
                        ok(s,"BEGIN ISOLATION LEVEL SERIALIZABLE")
                        assert ok(s,"SELECT sum(balance) FROM accounts")==["150"]
                    ca,_=a.execute("UPDATE accounts SET balance=0 WHERE id=1")
                    cb,_=b.execute("UPDATE accounts SET balance=0 WHERE id=2")
                    codes=[ca,cb]
                    for s,c in ((a,ca),(b,cb)):
                        if c=="00000":
                            codes.append(s.execute("COMMIT")[0])
                        else:
                            ok(s,"ROLLBACK")
                    assert "40001" in codes and all(c in ("00000","40001") for c in codes),codes
                    total=int(ok(a,"SELECT sum(balance) FROM accounts")[0])
                    assert total in (50,100),total
                    print(codes,"Remaining total:",total)
                else:
                    raise ValueError("Unknown experiment: "+name)
    print("PASS:",name)

if __name__=="__main__":
    if len(sys.argv)!=2:
        sys.exit("Usage: python3 experiments.py EXPERIMENT_ID")
    experiment(sys.argv[1])
