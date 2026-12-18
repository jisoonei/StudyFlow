"""Run only against perf_fixture.sql in a disposable, local, synthetic database."""
import asyncio
import math
import os
import socket
import subprocess
import sys
import time
from collections import Counter

import httpx

from sqlalchemy import text

from app import auth
from app.database import engine



async def main():
    url = engine.url
    if (url.host, url.port, url.database) != ("127.0.0.1", 33961, "studyflow"):
        raise RuntimeError("requires disposable fixture on loopback")
    with engine.connect() as db:
        if db.scalar(text("SELECT count(*) FROM users WHERE password_hash='dummy' AND id<=55")) != 55:
            raise RuntimeError("missing synthetic accounts")
    tokens = {i: {"Authorization": "Bearer " + auth.create_token(i)} for i in range(1, 56)}
    sock = socket.socket()
    sock.bind(("127.0.0.1", 0))
    base = f"http://127.0.0.1:{sock.getsockname()[1]}/api/v1/dashboard/summary"
    if not os.getenv("STUDYFLOW_SECRET"):
        raise RuntimeError("set a temporary secret shared with the worker")
    server = subprocess.Popen(
        [sys.executable, __file__, "--serve", str(sock.fileno())],
        pass_fds=[sock.fileno()],
    )
    sock.close()
    try:
        async with httpx.AsyncClient(timeout=45, trust_env=False, limits=httpx.Limits(max_keepalive_connections=60)) as client:
            for _ in range(100):
                if server.poll() is not None:
                    raise RuntimeError("API worker exited")
                try:
                    (await client.get(base.split("/dashboard")[0]+"/health")).raise_for_status()
                    break
                except httpx.ConnectError:
                    await asyncio.sleep(.1)
            else:
                raise RuntimeError("API worker startup timed out")

            async def one(uid, path):
                start = time.perf_counter()
                response = await client.get(base+path, headers=tokens[uid])
                ms = (time.perf_counter()-start)*1000
                response.raise_for_status()
                out = response.json()
                count = 10000 if uid <= 51 else {52:50000,53:100,54:0,55:0}[uid]
                assert out["totalMinutes"] == count*20
                first = anchor
                day = lambda t: (t+28800000)//86400000
                today = day(out["asOf"])
                daily = histories[count]
                trend = [daily[d] for d in range(today-6,today+1)]
                if path:
                    assert out["studyDays"] == len(daily)
                    assert out["longestStreak"] == len(daily)
                    assert sum(w["minutes"] for w in out["week"]) == sum(trend[-((today+3)%7+1):])
                    assert {day(d["dayStart"]):d["minutes"] for d in out["days"]} == {d:v for d,v in daily.items() if d>=today-92}
                else:
                    assert out["trend"] == trend
                    assert out["pending"] == (250 if uid<=52 else 50 if uid==53 else 0)
                    assert out["rolling7Minutes"] == sum(trend)
                assert out["streak"] == (len(daily) if count and day(first)==today else 0)
                return ms

            with engine.connect() as db:
                anchor = db.scalar(text("SELECT MAX(timestamp) FROM sessions WHERE user_id=1"))
            histories = {}
            for n in (0,100,10000,50000):
                daily = Counter()
                for k in range(n):
                    daily[(anchor-k*1800000+28800000)//86400000] += 20
                histories[n] = daily
            for path in ("", "/web"):
                for uid in (1,52,53,54):
                    await one(uid, path)
                for size in (20,30,40,50):
                    samples, waves = [], []
                    for _ in range(3):
                        times = await asyncio.gather(*(one(i,path) for i in range(1,size+1)))
                        samples.extend(times)
                        waves.append(round(sorted(times)[math.ceil(size*.95)-1],1))
                        await asyncio.sleep(.45)
                    p95 = round(sorted(samples)[math.ceil(len(samples)*.95)-1],1)
                    print(path or "core",size,p95,waves,flush=True)
    finally:
        server.terminate()
        server.wait(timeout=15)
    print("PASS 840 measured + 8 controls")


if __name__ == "__main__":
    if sys.argv[1:2] == ["--serve"]:
        import uvicorn
        from app.main import app
        os.sched_setaffinity(0, {0, 1})
        uvicorn.Server(uvicorn.Config(app, log_level="error")).run(sockets=[socket.socket(fileno=int(sys.argv[2]))])
    else:
        asyncio.run(main())
