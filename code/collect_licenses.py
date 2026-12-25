"""Collect the license notices of the npm packages bundled into the website.

The built site (dist/) contains code from React, Recharts and their
dependencies. Their MIT / ISC / BSD licenses ask that the copyright and
license notice travel with the code, so this writes them all into
dist/THIRD_PARTY_LICENSES.txt. Run it after `npm run build`:

  python3 code/collect_licenses.py
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LOCK = ROOT / "package-lock.json"
OUT = ROOT / "dist" / "THIRD_PARTY_LICENSES.txt"
NAMES = ("LICENSE", "LICENSE.md", "LICENSE.txt", "license", "LICENCE", "LICENCE.md", "LICENSE-MIT", "COPYING")


def main() -> None:
    lock = json.loads(LOCK.read_text(encoding="utf-8"))
    parts = [
        "Third-party software bundled in this website",
        "=" * 44,
        "",
        "This site includes code from the open-source packages below. Each one is",
        "used under its own license, reproduced here.",
        "",
    ]
    missing = []
    for key, info in sorted(lock["packages"].items()):
        if not key or info.get("dev"):
            continue  # skip the project itself and build-only tools
        pkg_dir = ROOT / key
        name = key.split("node_modules/")[-1]
        text = None
        for fname in NAMES:
            f = pkg_dir / fname
            if f.is_file():
                text = f.read_text(encoding="utf-8", errors="replace").strip()
                break
        parts += ["-" * 72, f"{name} {info.get('version', '')}  ({info.get('license', 'unknown')})", "-" * 72]
        if text:
            parts.append(text)
        else:
            missing.append(name)
            parts.append(f"License: {info.get('license', 'unknown')} (no license file shipped in the package)")
        parts.append("")
    OUT.write_text("\n".join(parts) + "\n", encoding="utf-8")
    print(f"Wrote {OUT} ({OUT.stat().st_size / 1024:.0f} KB); packages without a license file: {missing or 'none'}")


if __name__ == "__main__":
    main()
