"""Linux release worker. Rune owns scheduling, UI, and the decision to quit."""

import hashlib
import json
import os
import re
import select
import subprocess
import sys
import tarfile
import tempfile
import time
from pathlib import Path
from urllib.request import Request, urlopen

REPO = "4mp0/Cethiah"
API = f"https://api.github.com/repos/{REPO}/releases"
DOWNLOADS = f"https://github.com/{REPO}/releases/download"
CURRENT = Path(__file__).resolve().parent
ROOT = CURRENT.parent.parent
CACHE = ROOT / "cache" / "desktop-updates"
LAUNCH = Path.home() / ".local/bin/cethiah-desktop"


def version(value):
    if not re.fullmatch(r"(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)", value, re.ASCII):
        raise ValueError("Expected a stable X.Y.Z release")
    return tuple(map(int, value.split(".")))


def request(url):
    return urlopen(Request(url, headers={"User-Agent": "Cethiah-Linux-Updater"}), timeout=60)


def candidate(releases, installed):
    # A Windows-only release must not hide the latest Linux build.
    choices = []
    for item in releases:
        tag = item["tag_name"]
        if item["draft"] or item["prerelease"] or not re.fullmatch(r"v[0-9]+\.[0-9]+\.[0-9]+", tag):
            continue
        number = tag[1:]
        if version(number) <= version(installed):
            continue
        assets = {a["name"]: a for a in item["assets"] if a["state"] == "uploaded"}
        names = [n for n in assets if re.fullmatch(
            rf"cethiah-desktop-{re.escape(number)}-linux-x64-[a-f0-9]{{10}}\.tar\.gz", n)]
        if not names:
            continue
        if len(names) != 1 or names[0] + ".sha256" not in assets:
            raise ValueError(f"Missing checksum or ambiguous Linux package for {tag}")
        choices.append((version(number), number, names[0], assets[names[0]].get("digest")))
    return max(choices, default=None, key=lambda row: row[0])


def check():
    with request(API + "?per_page=100") as response:
        release = candidate(json.load(response), (CURRENT / "release-version").read_text().strip())
    if not release:
        return
    _, number, name, github_digest = release
    with request(f"{DOWNLOADS}/v{number}/{name}.sha256") as response:
        parts = response.read(1024).decode("ascii").split()
    if len(parts) != 2 or parts[1] != name or not re.fullmatch("[a-f0-9]{64}", parts[0]):
        raise ValueError("Invalid SHA-256 checksum file")
    if github_digest and github_digest != "sha256:" + parts[0]:
        raise ValueError("GitHub and the published checksum disagree")
    print(number, parts[0], name)


def verify(path, digest):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest() == digest


def stage(number, digest, name):
    CACHE.mkdir(parents=True, exist_ok=True)
    archive = CACHE / name
    if archive.exists() and verify(archive, digest):
        return
    with tempfile.TemporaryDirectory(dir=CACHE) as tmp:
        partial = Path(tmp) / name
        with request(f"{DOWNLOADS}/v{number}/{name}") as response, partial.open("wb") as out:
            total = int(response.headers.get("Content-Length", 0))
            while chunk := response.read(1024 * 1024):
                out.write(chunk)
                print(out.tell(), total, flush=True)
        print("verify", flush=True)
        if not verify(partial, digest):
            raise ValueError("Download failed SHA-256 verification")
        partial.replace(archive)


def install(number, digest, name):
    archive = CACHE / name
    if not verify(archive, digest):
        raise ValueError("Cached update failed SHA-256 verification")
    if (ROOT / "desktop").resolve() != CURRENT:
        raise ValueError("The installation changed. Restart before updating.")
    print("unpack", flush=True)
    with tempfile.TemporaryDirectory(dir=CACHE) as tmp:
        with tarfile.open(archive, "r:gz") as bundle:
            bundle.extractall(tmp, filter="data")
        package = Path(tmp) / name.removesuffix(".tar.gz")
        if (package / "RELEASE_VERSION").read_text().strip() != number:
            raise ValueError("Release version mismatch")
        result = subprocess.run(
            ["bash", "install.sh", "--stage-update"], cwd=package,
            env={**os.environ, "XDG_DATA_HOME": str(ROOT.parent)},
            capture_output=True, text=True, timeout=600,
        )
        if result.returncode:
            raise RuntimeError("Could not stage update: " + result.stderr.strip()[-300:])
        new = Path(result.stdout.splitlines()[-1]).resolve()
        if new.parent != CURRENT.parent or not (new / "update.py").is_file():
            raise ValueError("Invalid staged desktop")
    # Keep the supervisor independent of the GUI and its stdout progress pipe.
    with (CACHE / "apply.log").open("a") as log:
        subprocess.Popen(
            [sys.executable, "-I", __file__, "apply", str(os.getppid()), str(new), number, digest, name],
            start_new_session=True, stdin=subprocess.DEVNULL, stdout=log, stderr=log,
        )


def publish(key, target):
    with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
        link = Path(tmp) / key
        link.symlink_to(target)
        link.replace(ROOT / key)


def apply(parent, new, number, digest, name):
    # Rune requests a graceful quit after install() hands off. Never terminate the old app.
    try:
        fd = os.pidfd_open(parent)
    except ProcessLookupError:
        pass
    else:
        with os.fdopen(fd, "rb", buffering=0) as process:
            if not select.select([process], [], [], 120)[0]:
                raise TimeoutError("Still waiting for Cethiah to quit")
    previous = {key: (ROOT / key).resolve(strict=True) for key in ("cli", "desktop")}
    if previous["desktop"] != CURRENT:
        raise RuntimeError("Another install is already active")
    child = None
    try:
        for key, old in previous.items():
            (new / ("previous-" + key)).symlink_to(old)
            publish(key, new)
        child = subprocess.Popen([LAUNCH], env={**os.environ, "CETHIAH_UPDATE_PROBE": "1"})
        marker = new / "started"
        deadline = time.monotonic() + 90
        while child.poll() is None and time.monotonic() < deadline:
            if marker.exists() and marker.read_text() == str(child.pid):
                time.sleep(3)
                if child.poll() is None:
                    break
            time.sleep(0.25)
        else:
            raise RuntimeError("Replacement failed to start")
    except Exception:
        if child is not None and child.poll() is None:
            child.terminate()
            try:
                child.wait(timeout=10)
            except subprocess.TimeoutExpired:
                child.kill()
                child.wait()
        for key, old in previous.items():
            publish(key, old)
        (CURRENT / "rollback").write_text(f"{number} {digest}\n")
        subprocess.Popen([LAUNCH])
        raise
    (CACHE / name).unlink(missing_ok=True)
    marker.unlink(missing_ok=True)


if __name__ == "__main__":
    os.umask(0o077)
    action, *args = sys.argv[1:]
    if action == "apply":
        apply(int(args[0]), Path(args[1]), *args[2:])
    else:
        try:
            {"check": check, "stage": stage, "install": install}[action](*args)
        except Exception as error:
            print(str(error))
            sys.exit(1)
