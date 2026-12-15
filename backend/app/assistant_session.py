"""Bounded process-local short-term Mock sessions; no disk or external provider."""
from collections import OrderedDict, deque
from dataclasses import dataclass, field
from threading import RLock

from fastapi import HTTPException

TTL = 15 * 60
MAX_GLOBAL, MAX_OWNER, MAX_TURNS = 20, 2, 6
_LOCK = RLock()


@dataclass
class Conversation:
    owner: int
    expires: int
    turns: deque = field(default_factory=lambda: deque(maxlen=MAX_TURNS))


_SESSIONS: OrderedDict[str, Conversation] = OrderedDict()


def _prune(now):
    for key in list(_SESSIONS):
        if _SESSIONS[key].expires <= now:
            del _SESSIONS[key]


def prune(now):
    with _LOCK:
        _prune(now)


def _owned(uid, cid):
    item = _SESSIONS.get(cid)
    if item is None or item.owner != uid:
        raise HTTPException(409, "对话已失效，请开启新对话")
    return item


def history(uid, cid, now):
    with _LOCK:
        _prune(now)
        return tuple(_owned(uid, cid).turns)


def finish(uid, cid, now, *, fresh, start, message, answer):
    with _LOCK:
        _prune(now)
        if start and fresh:
            # A server-generated UUID cannot be supplied by the client.
            owned = [key for key, value in _SESSIONS.items() if value.owner == uid]
            while len(owned) >= MAX_OWNER:
                del _SESSIONS[owned.pop(0)]
            while len(_SESSIONS) >= MAX_GLOBAL:
                _SESSIONS.popitem(last=False)
            _SESSIONS[cid] = Conversation(uid, now + TTL)
        item = _owned(uid, cid)
        if fresh:
            item.turns.append((message, answer))
            item.expires = now + TTL
            _SESSIONS.move_to_end(cid)
        return {"id": cid, "turns": len(item.turns), "expiresAt": item.expires * 1000}


def clear(uid, cid):
    with _LOCK:
        item = _SESSIONS.get(cid)
        if item is not None and item.owner == uid:
            del _SESSIONS[cid]
