#!/usr/bin/env python3
"""Fail if the app's version strings or its build number disagree.

Run by scripts/package_app.sh before anything is packaged. Checks every
place DEVELOPMENT.md ("Bumping the version") lists, and that
default/app.conf [install] build equals the number derived from the
version: major*10000 + minor*100 + patch (1.25.2 -> 12502). Splunk Web
uses that build number to cache-bust the app's static assets, so a release
that doesn't raise it can leave browsers on the previous release's code.
"""
import configparser
import json
import re
import sys
from pathlib import Path

APP = Path(__file__).resolve().parent.parent


def derived_build(version):
    major, minor, patch = (int(p) for p in version.split("."))
    if minor > 99 or patch > 99:
        sys.exit(f"error: version {version}: minor/patch above 99 break the build-number scheme")
    return major * 10000 + minor * 100 + patch


def main():
    version = json.loads((APP / "app.manifest").read_text())["info"]["id"]["version"]
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        sys.exit(f"error: app.manifest version {version!r} is not MAJOR.MINOR.PATCH")

    conf = configparser.ConfigParser(interpolation=None, strict=False)
    conf.read(APP / "default" / "app.conf")
    pkg = json.loads((APP / "package.json").read_text())
    lock = json.loads((APP / "package-lock.json").read_text())

    found = {
        "default/app.conf [launcher] version": conf.get("launcher", "version"),
        "default/app.conf [id] version": conf.get("id", "version"),
        "package.json version": pkg["version"],
        "package-lock.json version": lock["version"],
        'package-lock.json packages[""].version': lock["packages"][""]["version"],
    }
    for page in ("RelationshipExplorer", "HealthPage", "HelpPage"):
        src = (APP / "src/main/webapp/pages" / page / "App.jsx").read_text()
        m = re.search(r"const APP_VERSION = '([^']+)'", src)
        found[f"APP_VERSION in pages/{page}/App.jsx"] = m.group(1) if m else "(missing)"

    problems = [f"  {where}: {got} (expected {version})" for where, got in found.items() if got != version]

    build = conf.get("install", "build")
    expected = str(derived_build(version))
    if build != expected:
        problems.append(f"  default/app.conf [install] build: {build} (expected {expected} for {version})")

    if problems:
        print(f"error: version mismatch with app.manifest ({version}):", file=sys.stderr)
        print("\n".join(problems), file=sys.stderr)
        print("See DEVELOPMENT.md, 'Bumping the version'.", file=sys.stderr)
        sys.exit(1)
    print(f"version {version}, build {build}: consistent")


if __name__ == "__main__":
    main()
