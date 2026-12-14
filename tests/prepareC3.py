"""Recreate two pinned, source-only Docker build contexts. No network or deployment."""
import hashlib
import io
from pathlib import Path
import subprocess
import sys
import tarfile

BASE = "863a7dfe1b5fbc8c6f8a087012ec443ef1d630a0"
NEXT = "18d048529ba6dbe9ced4810eb3cb945bd2e72e5a"
REV = "alembic/versions/b6a000000001_task_create_receipts.py"


def snapshot(repo, commit):
    def git(*args):
        return subprocess.check_output(["git", "--no-replace-objects", "-C", repo, *args])

    entries = git("ls-tree", "-r", commit + ":backend").decode().splitlines()
    files = {}
    for entry in entries:
        metadata, name = entry.split("\t", 1)
        if name not in {"Dockerfile", "requirements.txt", "alembic.ini"} and not name.startswith(("app/", "alembic/")):
            continue
        mode, kind, oid = metadata.split()
        if mode != "100644" or kind != "blob" or ".." in Path(name).parts:
            raise ValueError("Unexpected build input")
        files[name] = git("cat-file", "blob", oid)
    return files


def archive(files):
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w", format=tarfile.USTAR_FORMAT) as tar:
        for name, data in sorted(files.items()):
            info = tarfile.TarInfo(name)
            info.size = len(data)
            tar.addfile(info, io.BytesIO(data))
    return buf.getvalue()


def prepare(repo, dest):
    old, new = snapshot(repo, BASE), snapshot(repo, NEXT)
    changed = {p for p in old.keys() | new.keys() if old.get(p) != new.get(p)}
    if changed != {REV, "app/main.py", "app/models.py", "app/task_requests.py"}:
        raise ValueError("Unexpected backend changes")
    fallback = {**old, REV: new[REV]}
    dest.mkdir(exist_ok=False)
    checksums = []
    for name, files in [("candidate-b6.tar", new), ("compat-old-b6.tar", fallback)]:
        data = archive(files)
        (dest / name).write_bytes(data)
        checksums.append(hashlib.sha256(data).hexdigest() + "  " + name)
    (dest / "SHA256SUMS").write_text("\n".join(checksums) + "\n", encoding="ascii")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("Usage: python tests/prepareC3.py LOCAL_GIT_REPO NEW_OUTPUT_DIRECTORY")
    prepare(Path(sys.argv[1]), Path(sys.argv[2]))
