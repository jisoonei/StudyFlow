"""Run from backend with python tests/quota_offline.py. Synthetic receipts only."""
import os
import sys
import tempfile
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from dataclasses import replace
import unittest

if __name__ != "__main__":
    raise RuntimeError("Run as a standalone isolated migration test")

root = Path(__file__).resolve().parents[1]
os.chdir(root)
sys.path.insert(0, str(root))
tmp = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = "sqlite:///" + str(Path(tmp.name) / "test.db")
from alembic.config import Config
from alembic import command
from sqlalchemy import delete, select, inspect
from app.database import SessionLocal, engine
from app.models import User, QuotaGate, QuotaEvent
from app.quota import Balance, Ledger, Verified, Policy, day_start, DAY, MINUTE

cfg = Config("alembic.ini")
OLD = "f1a05b300001"
NOW = 1800000000000
policy = Policy(enabled=True, expires_ms=NOW + 3*DAY, free=1, account_cap=5,
                site_cap=8, minute_cap=3, rewards=True, daily_grants=2,
                per_grant_cap=2, net_ecpm=59000, share_bps=5000, worst_cost=10)


def race(call):
    barrier = Barrier(8)
    def run(i):
        barrier.wait()
        return call(i).status
    with ThreadPoolExecutor(max_workers=8) as pool:
        return list(pool.map(run, range(8)))


class Cases(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        command.upgrade(cfg, OLD)
        with SessionLocal.begin() as db:
            for uid in range(1, 10):
                db.add(User(id=uid, username=f"demo{uid}", password_hash="fixture", created_at=NOW))
        command.upgrade(cfg, "head")

    @classmethod
    def tearDownClass(cls):
        engine.dispose()
        tmp.cleanup()

    def setUp(self):
        self.now = NOW
        with SessionLocal.begin() as db:
            db.execute(delete(QuotaEvent))
            db.get(QuotaGate, 1).last_ms = 0
        self.ledger = self.make()

    def make(self, p=policy):
        return Ledger(SessionLocal, p, clock=lambda:self.now,
                      verifier=lambda key: Verified(key, 1, self.now))

    def rows(self):
        with SessionLocal() as db:
            return db.scalars(select(QuotaEvent)).all()

    def test_closed(self):
        self.assertEqual(Ledger(SessionLocal).reserve(1,"x","a"*64).status,"disabled")
        for field in ("enabled","rewards","share_bps","daily_grants","net_ecpm","worst_cost","expires_ms"):
            self.assertEqual(self.make(replace(policy,**{field:0})).grant(1,"x").status,"disabled")
        self.assertEqual(self.make(replace(policy,net_ecpm=1)).grant(1,"x").status,"disabled")
        self.assertEqual(Ledger(SessionLocal,policy).grant(1,{"isEnded":True}).units,0)
        self.assertEqual(self.rows(),[])

    def test_verifier_and_binding(self):
        q=self.ledger
        for result in (True, None, {"isEnded":True}, Verified("a",2,NOW),
                       Verified("a",1,NOW-DAY), Verified("a",1,NOW+1)):
            q.verifier=lambda _:result
            self.assertEqual(q.grant(1,"x").units,0)
        q.verifier=lambda _:1/0
        self.assertEqual(q.grant(1,"x").units,0)
        self.assertEqual(self.rows(),[])

    def test_one_receipt_across_workers_and_accounts(self):
        result=race(lambda i:self.ledger.grant(1,"shared"))
        self.assertEqual(result.count("credited"),1)
        self.assertEqual(result.count("duplicate"),7)
        self.ledger.verifier=lambda _:Verified("shared",2,NOW)
        self.assertEqual(self.ledger.grant(2,"x").units,0)
        self.assertEqual([r.units for r in self.rows()],[2])

    def test_daily_grants_race(self):
        self.assertEqual(race(lambda i:self.ledger.grant(1,str(i))).count("credited"),2)
        self.assertEqual(sum(r.units for r in self.rows()),4)

    def test_hold_and_replay(self):
        q=self.ledger
        self.assertEqual(race(lambda i:q.reserve(1,"one","a"*64)).count("reserved"),1)
        self.assertEqual(q.reserve(1,"one","b"*64).status,"conflict")
        self.assertEqual(q.settle(2,"one").status,"unchanged")
        self.now+=DAY
        self.assertEqual(q.reserve(1,"two","a"*64).status,"busy")
        self.assertEqual(q.settle(1,"one").status,"settled")
        self.assertEqual(q.settle(1,"one").status,"unchanged")
        self.assertEqual(q.reserve(1,"one","a"*64).status,"duplicate")
        self.assertEqual(len(self.rows()),1)

    def test_free_first_then_grants_and_rate(self):
        q=self.ledger
        q.grant(1,"receipt")
        for i,bucket in enumerate(["free","reward","reward"]):
            self.assertEqual(q.reserve(1,str(i),"a"*64).bucket,bucket)
            q.settle(1,str(i))
        self.assertEqual(q.reserve(1,"next","a"*64).status,"rate")
        self.now+=MINUTE
        self.assertEqual(q.reserve(1,"next","a"*64).status,"empty")
        self.assertEqual(q.reserve(2,"next","a"*64).bucket,"free")

    def test_balance_is_isolated_and_grants_are_capped(self):
        q = self.make(replace(policy, account_cap=2))
        self.assertEqual(q.balance(99), Balance())
        self.assertEqual(q.grant(1, "first").units, 1)
        self.assertEqual(q.grant(1, "second").units, 0)
        self.assertEqual(q.balance(1), Balance(1, 1))
        self.assertEqual(q.balance(2), Balance(1, 0))
        q.reserve(1, "one", "a"*64)
        self.assertEqual(q.balance(1), Balance(0, 1, True))
        q.settle(1, "one")
        self.assertEqual(q.balance(1), Balance(0, 1))
        self.assertEqual(len(self.rows()), 2)

    def test_no_public_route(self):
        from app.main import app
        paths = app.openapi()["paths"]
        self.assertTrue(any("tasks" in p for p in paths))
        self.assertFalse(any(any(t in p for t in ("quota", "reward", "ads")) for p in paths))

    def test_global_limit(self):
        q=self.make(replace(policy,site_cap=2))
        self.assertEqual(race(lambda i:q.reserve(i+1,"id","a"*64)).count("reserved"),2)
        self.assertEqual(len(self.rows()),2)

    def test_midnight(self):
        q=self.ledger
        self.now=day_start(NOW)+DAY-1
        q.grant(1,"before")
        self.now+=1
        self.assertEqual(q.grant(1,"before").status,"duplicate")
        self.assertEqual(q.reserve(1,"first","b"*64).bucket,"free")
        q.settle(1,"first")
        self.assertEqual(q.reserve(1,"extra","b"*64).status,"empty")
        self.now-=1
        with self.assertRaises(RuntimeError):
            q.grant(1,"backwards")

    def test_rolling_cap(self):
        q=self.make(replace(policy,free=1,account_cap=1))
        self.now=day_start(NOW)+DAY-MINUTE
        q.reserve(1,"first","c"*64)
        q.settle(1,"first")
        self.now+=MINUTE
        self.assertEqual(q.reserve(1,"next","c"*64).status,"cap")
        self.now+=DAY-MINUTE
        self.assertEqual(q.reserve(1,"next","c"*64).status,"reserved")

    def test_migration(self):
        command.downgrade(cfg, OLD)
        self.assertNotIn("assistant_quota_events",inspect(engine).get_table_names())
        command.upgrade(cfg,"head")
        self.ledger.grant(1,"keep")
        with self.assertRaisesRegex(RuntimeError,"Retain"):
            command.downgrade(cfg,OLD)
        self.assertEqual(len(self.rows()),1)
        with SessionLocal() as db:
            self.assertEqual(db.get(User,1).username,"demo1")


unittest.main(verbosity=2)
