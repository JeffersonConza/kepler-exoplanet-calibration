"""Export compact real locked-test Kepler data for the interactive React app (app/keplerData.json)."""

import csv
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
METRICS = json.loads((ROOT / "results" / "metrics.json").read_text(encoding="utf-8"))
LOCKED_TEST = ROOT / "data" / "locked_test.csv"
OUT = ROOT / "app" / "keplerData.json"

FEATURES = ["koi_period", "koi_duration", "koi_depth", "koi_prad", "koi_model_snr"]


def sigmoid(z: float) -> float:
    if z >= 0:
        e = math.exp(-z)
        return 1.0 / (1.0 + e)
    e = math.exp(z)
    return e / (1.0 + e)


def predict(row: dict[str, float], std: dict, model: dict, feats: list[str]) -> float:
    z = float(model["intercept"])
    for f in feats:
        x = (math.log10(row[f]) - std[f]["mean_log10"]) / std[f]["std_log10"]
        z += float(model["parameters"][f]) * x
    return sigmoid(z)


def main() -> None:
    std = METRICS["standardization"]
    m2 = METRICS["models"]["simple_2feat"]
    m5 = METRICS["models"]["full_5feat"]

    rows = []
    with LOCKED_TEST.open("r", encoding="utf-8") as fh:
        reader = csv.DictReader(fh)
        for r in reader:
            vals = {f: float(r[f]) for f in FEATURES}
            p5 = predict(vals, std, m5, FEATURES)
            p2 = predict(vals, std, m2, ["koi_prad", "koi_model_snr"])
            y = int(r["label"])
            rows.append({
                "kepid": r["kepid"],
                "kepoi_name": r["kepoi_name"],
                "disposition": r["koi_disposition"],
                "y": y,
                "vals": vals,
                "p5": p5,
                "p2": p2,
            })

    assert len(rows) == METRICS["data"]["test_rows"], f"Expected {METRICS['data']['test_rows']} rows, got {len(rows)}"

    # Verify exact agreement with metrics.json default 0.20/0.80 policy counts
    conf_cnt = sum(1 for r in rows if r["p5"] >= 0.80)
    disc_cnt = sum(1 for r in rows if r["p5"] <= 0.20)
    assert conf_cnt == m5["policy"]["confirm_count"], f"confirm_count mismatch: {conf_cnt}"
    assert disc_cnt == m5["policy"]["discard_count"], f"discard_count mismatch: {disc_cnt}"

    # Pick 4 representative REAL locked-test KOIs (keeping slider ranges readable)
    def pick_best(cands, key_fn):
        if not cands:
            raise RuntimeError("No matching candidate found for preset")
        return min(cands, key=key_fn)

    # 1. Small Earth/super-Earth confirmed planet (0.8 <= radius <= 2.2, high p5)
    p_earth = pick_best(
        [r for r in rows if r["y"] == 1 and 0.8 <= r["vals"]["koi_prad"] <= 2.2 and r["p5"] >= 0.65 and 5 <= r["vals"]["koi_period"] <= 80],
        lambda r: abs(r["vals"]["koi_prad"] - 1.5),
    )
    # 2. High-confidence confirmed planet (p5 >= 0.88, moderate values)
    p_high = pick_best(
        [r for r in rows if r["y"] == 1 and r["p5"] >= 0.88 and r["vals"]["koi_prad"] <= 4.0 and r["vals"]["koi_period"] <= 150 and r["vals"]["koi_model_snr"] <= 500],
        lambda r: -r["p5"],
    )
    # 3. Giant-radius false positive (radius >= 15, p5 <= 0.08)
    p_giant = pick_best(
        [r for r in rows if r["y"] == 0 and 15 <= r["vals"]["koi_prad"] <= 60 and r["p5"] <= 0.08 and r["vals"]["koi_period"] <= 100 and r["vals"]["koi_depth"] <= 50000 and r["vals"]["koi_model_snr"] <= 500],
        lambda r: abs(r["vals"]["koi_prad"] - 25.0),
    )
    # 4. Ambiguous "I don't know" KOI (0.47 <= p5 <= 0.53)
    p_ambig = pick_best(
        [r for r in rows if 0.47 <= r["p5"] <= 0.53 and r["vals"]["koi_prad"] <= 10 and r["vals"]["koi_period"] <= 150 and r["vals"]["koi_model_snr"] <= 200],
        lambda r: abs(r["p5"] - 0.50),
    )

    def fmt_preset(key: str, label: str, note: str, r: dict) -> dict:
        return {
            "id": key,
            "label": label,
            "note": note,
            "kepid": r["kepid"],
            "kepoi_name": r["kepoi_name"],
            "actual": r["disposition"],
            "p5": round(r["p5"], 4),
            "koi_period": round(r["vals"]["koi_period"], 3),
            "koi_duration": round(r["vals"]["koi_duration"], 3),
            "koi_depth": round(r["vals"]["koi_depth"], 1),
            "koi_prad": round(r["vals"]["koi_prad"], 2),
            "koi_model_snr": round(r["vals"]["koi_model_snr"], 1),
        }

    presets = [
        fmt_preset("super_earth", "Super-Earth Planet", "Small radius, steady transit", p_earth),
        fmt_preset("confident_planet", "High-Confidence Planet", "Small radius, brief crisp dip", p_high),
        fmt_preset("giant_fp", "Giant False Positive", "Huge radius, typical of eclipsing binaries", p_giant),
        fmt_preset("idk_case", "Borderline Mystery", "Stays in \"I don't know\" zone", p_ambig),
    ]

    # Compact [p5, p2, y] triples for exact live threshold exploration over all 1,465 locked-test KOIs
    test_points = [[round(r["p5"], 5), round(r["p2"], 5), r["y"]] for r in rows]

    payload = {
        "data": METRICS["data"],
        "standardization": std,
        "models": METRICS["models"],
        "predictionCheck": METRICS["prediction_check"],
        "presets": presets,
        "testPoints": test_points,
    }

    OUT.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {OUT} ({OUT.stat().st_size / 1024:.1f} KB)")
    print("Presets:")
    for p in presets:
        print(" ", p["id"], p["kepoi_name"], p["actual"], "p5=", p["p5"], "prad=", p["koi_prad"], "snr=", p["koi_model_snr"], "period=", p["koi_period"], "dur=", p["koi_duration"], "depth=", p["koi_depth"])


if __name__ == "__main__":
    main()
