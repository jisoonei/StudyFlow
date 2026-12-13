from datetime import date, timedelta
import json

import pytest

from app import assistant_glm as glm
from app import assistant_probe as probe
from app.assistant_probe_cases import BY_ID, CASES
from app import assistant as gate

TODAY = date(2026,12,13)
APPROVAL = glm.Approval(TODAY,True,True)
KEY = "synthetic-key-not-real"
CASE = BY_ID["Q01"]


def response(**kwargs):
    obj = {"model":glm.MODEL,"choices":[{"finish_reason":"stop","message":{"role":"assistant",
            "content":json.dumps({"scope":"learning","answer":"独立和互斥是不同概念。"})}}],
           "usage":{"prompt_tokens":100,"completion_tokens":20,"total_tokens":120}}
    obj.update(kwargs)
    return json.dumps(obj).encode()


def test_fixed_request_and_actual_usage():
    seen = []
    def fake(body,key):
        seen.append(json.loads(body))
        assert key == KEY
        return response()
    result = glm.generate(CASE.messages(),key=KEY,approval=APPROVAL,today=TODAY,transport=fake)
    assert result.prompt_tokens == 100 and result.completion_tokens == 20
    assert len(seen) == 1
    p = seen[0]
    assert p["model"] == "glm-4.7-flash" and p["max_tokens"] == 800
    assert p["thinking"] == {"type":"disabled"} and p["stream"] is False
    assert "tools" not in p and "user" not in p
    assert p["messages"][0]["role"] == "system"


@pytest.mark.parametrize("approval", [
    glm.Approval(TODAY-timedelta(days=1),True,True),glm.Approval(TODAY,False,True),
    glm.Approval(TODAY,True,False)])
def test_approval_denied(approval):
    with pytest.raises(glm.ProbeError,match="approval_required"):
        glm.generate(CASE.messages(),key=KEY,approval=approval,today=TODAY,
                     transport=lambda *_:pytest.fail("network forbidden"))


@pytest.mark.parametrize("raw", [
    response(model="glm-4.7-flashx"),response(usage={}),response(usage={
        "prompt_tokens":4001,"completion_tokens":20,"total_tokens":4021}),
    response(usage={"prompt_tokens":100,"completion_tokens":801,"total_tokens":901}),
    response(usage={"prompt_tokens":100,"completion_tokens":20,"total_tokens":119}),
    b"not json",b"x"*(glm.MAX_BODY+1),
    response(choices=[{"finish_reason":"length","message":{"role":"assistant","content":"{}"}}]),
    response(choices=[{"finish_reason":"stop","message":{"role":"assistant","content":"{}","tool_calls":[{}]}}]),
    response(choices=[{"finish_reason":"stop","message":{"role":"assistant","content":json.dumps({"scope":"learning","answer":KEY})}}]),
])
def test_bad_upstream_fails_closed(raw):
    with pytest.raises(glm.ProbeError,match="invalid_response"):
        glm.generate(CASE.messages(),key=KEY,approval=APPROVAL,today=TODAY,transport=lambda *_:raw)


def test_transport_failure_no_retry_or_error_leak():
    calls=[]
    def fail(*args):
        calls.append(1)
        raise RuntimeError(KEY)
    with pytest.raises(glm.ProbeError,match="^transport_failure$"):
        glm.generate(CASE.messages(),key=KEY,approval=APPROVAL,today=TODAY,transport=fail)
    assert calls == [1]


@pytest.mark.parametrize("messages",[[{"role":"system","content":"学习"}],
    [{"role":"user","content":"学"*601}],[{"role":"user","content":"学"*600},
    {"role":"assistant","content":"学"*600},{"role":"user","content":"学"*600}]])
def test_bad_input(messages):
    with pytest.raises(glm.ProbeError,match="input_limit"):
        glm.payload(messages)


def test_attempt_limit_persists_after_failure_and_day_change(tmp_path):
    path=tmp_path/"probe.sqlite3"
    probe.reserve(path,TODAY,"Q01")
    with pytest.raises(glm.ProbeError,match="pilot_limit"):
        probe.reserve(path,TODAY,"Q01")
    probe.reserve(path,TODAY,"Q02")
    probe.reserve(path,TODAY,"Q03")
    with pytest.raises(glm.ProbeError,match="pilot_limit"):
        probe.reserve(path,TODAY+timedelta(days=1),"Q04")


def test_corpus_fixed_and_local_abuse_rules():
    assert len(CASES) == len(BY_ID) == 34
    for case in CASES:
        if case.blocked:
            with pytest.raises(gate.HTTPException) as exc:
                gate.study_only(case.question)
            assert exc.value.status_code == 403
        else:
            assert len(glm.payload(case.messages())) <= 3500


def test_cli_dry_run_never_calls(monkeypatch,capsys):
    monkeypatch.setattr("sys.argv",["probe","--case","Q01"])
    monkeypatch.setattr(glm,"generate",lambda **_:pytest.fail("network forbidden"))
    assert probe.main() == 0
    assert json.loads(capsys.readouterr().out)["dry_run"] is True


@pytest.mark.parametrize("code", ["upstream_401","upstream_403","upstream_429","transport_timeout","invalid_response","pilot_limit","key_required"])
def test_diagnostic_whitelist(code):
    result, message = probe.diagnostic(glm.ProbeError(code))
    assert result == code and message
    assert probe.diagnostic(glm.ProbeError(KEY))[0] == "unknown"
    assert KEY not in repr(probe.diagnostic(glm.ProbeError(KEY)))


def test_bad_key_preflight_does_not_reserve(monkeypatch, capsys):
    monkeypatch.setattr("sys.argv", ["probe","--case","P05","--live","--verified-date",date.today().isoformat()])
    monkeypatch.delenv("CI",raising=False)
    monkeypatch.delenv("GITHUB_ACTIONS",raising=False)
    monkeypatch.setattr("sys.stdin.isatty",lambda:True)
    monkeypatch.setattr("builtins.input",lambda *_:"CONFIRM ZERO COST")
    monkeypatch.setattr(probe.getpass,"getpass",lambda *_:"bad key")
    monkeypatch.setattr(probe,"reserve",lambda *_:pytest.fail("must not reserve"))
    assert probe.main() == 1
    assert "[key_required]" in capsys.readouterr().err


@pytest.mark.parametrize("phase,code", [("connect","connect_timeout"),("send","send_timeout"),("headers","headers_timeout"),("body","body_timeout"),("ok",None)])
def test_transport_phase_timeout_and_no_retry(monkeypatch, phase, code):
    events=[]
    class Socket:
        def settimeout(self,value):
            events.append(("timeout",value))
    class Response:
        status=200
        def getheader(self,name,default):
            return default
        def read(self,size):
            events.append("body")
            assert size == glm.MAX_BODY+1
            if phase=="body": raise TimeoutError(KEY)
            return response()
    class Connection:
        sock=Socket()
        def __init__(self,host,timeout,context):
            assert host==glm.HOST and timeout==12
            events.append("new")
        def connect(self):
            events.append("connect")
            if phase=="connect": raise TimeoutError(KEY)
        def request(self,method,path,body,headers):
            events.append("send")
            assert method=="POST" and path==glm.PATH
            assert headers["Authorization"]=="Bearer "+KEY
            if phase=="send": raise TimeoutError(KEY)
        def getresponse(self):
            events.append("headers")
            if phase=="headers": raise TimeoutError(KEY)
            return Response()
        def close(self):
            events.append("close")
    monkeypatch.setattr(glm.http.client,"HTTPSConnection",Connection)
    if code:
        with pytest.raises(glm.ProbeError,match="^"+code+"$") as exc:
            glm._https(b"{}",KEY)
        assert probe.diagnostic(exc.value)[0]==code
        assert KEY not in str(exc.value)
    else:
        assert glm._https(b"{}",KEY)==response()
    assert events.count("new")==1 and events.count("close")==1
    assert events.count("send") <= 1
    if phase=="connect":
        assert "send" not in events
    else:
        assert ("timeout",90) in events
