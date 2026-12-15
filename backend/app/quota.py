"""Internal allowance accounting only. No routes, SDK, provider or default verifier."""
from contextlib import contextmanager
from dataclasses import dataclass
from hashlib import sha256
import re
import time
from typing import Callable

from sqlalchemy import func, select, update

from .models import QuotaEvent as Event, QuotaGate as Gate, User

DAY = 86_400_000
OFFSET = 8 * 3_600_000
MINUTE = 60_000


def day_start(ms):
    return (ms + OFFSET) // DAY * DAY - OFFSET


def positive(value):
    return type(value) is int and 0 < value <= 2_147_483_647


@dataclass(frozen=True)
class Policy:
    enabled: bool = False
    expires_ms: int = 0
    free: int = 0
    account_cap: int = 0
    site_cap: int = 0
    minute_cap: int = 0
    rewards: bool = False
    daily_grants: int = 0
    per_grant_cap: int = 0
    # Both costs in the same integer microcurrency unit. No floating point.
    net_ecpm: int = 0
    share_bps: int = 0
    worst_cost: int = 0

    def active(self, now):
        return (self.enabled is True and type(self.expires_ms) is int
                and self.expires_ms > now
                and all(map(positive, (self.free, self.site_cap, self.account_cap, self.minute_cap)))
                and self.minute_cap <= 3 and self.free <= self.account_cap)

    def reward_size(self):
        if self.rewards is not True or not all(map(positive, (
            self.net_ecpm, self.worst_cost, self.share_bps, self.daily_grants, self.per_grant_cap
        ))) or self.share_bps > 10_000:
            return 0
        return min(self.per_grant_cap, self.net_ecpm * self.share_bps // (10_000 * 1000 * self.worst_cost))


@dataclass(frozen=True)
class Verified:
    # Returned only by a trusted server verifier, never deserialized from a client.
    event: str
    user_id: int
    completed_ms: int


@dataclass(frozen=True)
class Result:
    status: str
    units: int = 0
    bucket: str = ""


@dataclass(frozen=True)
class Balance:
    # Informational only. A reservation must still check site, rate and concurrency limits.
    free: int = 0
    reward: int = 0
    pending: bool = False


def digest(kind, value):
    return sha256((kind + ":" + value).encode()).hexdigest()


def valid_id(value):
    return isinstance(value, str) and bool(re.fullmatch(r"[A-Za-z0-9_.:-]{1,128}", value))


class Ledger:
    def __init__(self, sessions, policy=Policy(), *, verifier: Callable | None = None,
                 clock=lambda: time.time_ns() // 1_000_000):
        self.sessions, self.policy = sessions, policy
        self.verifier, self.clock = verifier, clock

    @contextmanager
    def _transaction(self):
        # First statement takes SQLite's writer lock / MySQL's singleton row lock.
        # Never perform a network call here. All quota writers must take this lock.
        with self.sessions.begin() as db:
            db.execute(update(Gate).where(Gate.id == 1).values(last_ms=Gate.last_ms))
            gate = db.get(Gate, 1)
            now = self.clock()
            if not gate or type(now) is not int or now < gate.last_ms:
                raise RuntimeError("Quota clock or gate unavailable")
            gate.last_ms = now
            yield db, now

    def balance(self, uid):
        """Current Beijing-day units, not permission to contact any provider."""
        p = self.policy
        if not positive(uid) or not p.active(self.clock()):
            return Balance()
        with self._transaction() as (db, now):
            if not p.active(now) or not db.get(User, uid):
                return Balance()
            mine = Event.user_id == uid
            totals = dict(db.execute(select(Event.bucket, func.sum(Event.units))
                .where(mine, Event.at_ms >= day_start(now)).group_by(Event.bucket)).all())
            held = db.scalar(select(Event.key_hash).where(mine, Event.state == "held").limit(1))
            return Balance(max(0, p.free + int(totals.get("free", 0))),
                           max(0, int(totals.get("reward", 0))), held is not None)

    def grant(self, uid, proof):
        p = self.policy
        amount = p.reward_size()
        if not positive(uid) or not amount or not self.verifier or not p.active(self.clock()):
            return Result("disabled")
        try:
            receipt = self.verifier(proof)
        except Exception:
            return Result("unverified")
        if (not isinstance(receipt, Verified) or not positive(receipt.user_id)
                or receipt.user_id != uid or not valid_id(receipt.event)
                or type(receipt.completed_ms) is not int):
            return Result("unverified")
        # Global uniqueness across users, devices, days and policy changes.
        key = digest("reward", receipt.event)
        with self._transaction() as (db, now):
            if not p.active(now) or not db.get(User, uid):
                return Result("disabled")
            previous = db.get(Event, key)
            if previous:
                return Result("duplicate" if previous.user_id == uid else "unverified")
            start = day_start(now)
            if not start <= receipt.completed_ms <= now:
                return Result("expired")
            count, granted = db.execute(select(func.count(), func.coalesce(func.sum(Event.units), 0))
                .where(Event.user_id == uid, Event.bucket == "reward",
                       Event.units > 0, Event.at_ms >= start)).one()
            amount = min(amount, p.account_cap - p.free - int(granted))
            if count >= p.daily_grants or amount <= 0:
                return Result("cap")
            db.add(Event(key_hash=key, user_id=uid, bucket="reward", units=amount,
                         at_ms=now, state="credited", binding=key))
            return Result("credited", amount, "reward")

    def reserve(self, uid, request_id, binding):
        """One NEW reservation only. Binding is a caller-supplied server HMAC, never raw text."""
        p = self.policy
        if not p.active(self.clock()):
            return Result("disabled")
        if not positive(uid) or not valid_id(request_id) or not isinstance(binding, str) or not re.fullmatch(
                "[0-9a-f]{64}", binding):
            return Result("invalid")
        key = digest("request", f"{uid}:{request_id}")
        with self._transaction() as (db, now):
            if not p.active(now) or not db.get(User, uid):
                return Result("disabled")
            previous = db.get(Event, key)
            if previous:
                return Result("duplicate" if previous.binding == binding else "conflict")
            mine = Event.user_id == uid
            spent = Event.units < 0
            def count(*criteria):
                return db.scalar(select(func.count()).select_from(Event).where(spent, *criteria))
            if count(mine, Event.state == "held"):
                return Result("busy")
            if count(mine, Event.at_ms > now - MINUTE) >= p.minute_cap:
                return Result("rate")
            if count(mine, Event.at_ms > now - DAY) >= p.account_cap:
                return Result("cap")
            today = Event.at_ms >= day_start(now)
            if count(today) >= p.site_cap or count(mine, today) >= p.account_cap:
                return Result("cap")
            if count(mine, today, Event.bucket == "free") < p.free:
                bucket = "free"
            else:
                balance = db.scalar(select(func.sum(Event.units)).where(
                    mine, today, Event.bucket == "reward"))
                if not balance or balance <= 0:
                    return Result("empty")
                bucket = "reward"
            db.add(Event(key_hash=key, user_id=uid, bucket=bucket, units=-1,
                         at_ms=now, state="held", binding=binding))
            return Result("reserved", 1, bucket)

    def settle(self, uid, request_id):
        """Only after confirmed completion. Unknown outcomes stay held for reconciliation."""
        if not positive(uid) or not valid_id(request_id):
            return Result("invalid")
        with self._transaction() as (db, _):
            event = db.get(Event, digest("request", f"{uid}:{request_id}"))
            if not event or event.user_id != uid or event.state != "held":
                return Result("unchanged")
            event.state = "spent"
            return Result("settled")
