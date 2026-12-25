"""Check that a re-run of the analysis reproduces the committed results.

Usage:
  cp results/metrics.json /tmp/metrics_committed.json
  python3 code/kepler_analysis.py
  python3 tests/check_metrics.py /tmp/metrics_committed.json results/metrics.json

Integers and text must match exactly. Decimal numbers may differ only by tiny
floating-point noise (relative 1e-6), which can appear on another CPU.
"""

import json
import math
import sys


def compare(a, b, path, problems):
    if isinstance(a, dict):
        if not isinstance(b, dict) or set(a) != set(b):
            problems.append(f"{path}: keys differ")
            return
        for key in a:
            compare(a[key], b[key], f"{path}.{key}", problems)
    elif isinstance(a, list):
        if not isinstance(b, list) or len(a) != len(b):
            problems.append(f"{path}: list length differs")
            return
        for i, (x, y) in enumerate(zip(a, b)):
            compare(x, y, f"{path}[{i}]", problems)
    elif isinstance(a, float) or isinstance(b, float):
        if not math.isclose(a, b, rel_tol=1e-6, abs_tol=1e-9):
            problems.append(f"{path}: {a} != {b}")
    elif a != b:
        problems.append(f"{path}: {a!r} != {b!r}")


def main() -> None:
    committed = json.load(open(sys.argv[1], encoding="utf-8"))
    rerun = json.load(open(sys.argv[2], encoding="utf-8"))
    problems: list[str] = []
    compare(committed, rerun, "metrics", problems)
    if problems:
        print(f"FAIL: {len(problems)} differences")
        for msg in problems[:30]:
            print("  -", msg)
        sys.exit(1)
    print("ok: the re-run reproduces results/metrics.json")


if __name__ == "__main__":
    main()
