"""Rebuild the candidate reference from the supplied MASTER workbook.
Outputs only aggregate parameters, no participant records.
Usage: python build_reference.py /path/to/MASTER.xlsx
"""

import argparse
import hashlib
import json
from pathlib import Path

import pandas as pd


def build(path):
    s = pd.read_excel(path, sheet_name="BIRLAMCHI_MALUMOTLAR")
    assert len(s) == 2038 and s["ID code"].is_unique
    d = pd.DataFrame()
    d["sex"] = s.Gender.map({"Ўғил": "M", "Қиз": "F"})
    d["band"] = (s["Age (months)"] // 6 * 6).astype(int)
    h = s["Height (cm)"]
    lu = s["Shoulder Length (cm)"] + s["Forearm Length (cm)"]
    ll = s["Thigh Length (cm)"] + s["Calf Length (cm)"]
    d["q"] = (lu + ll) / h
    d["ffmi"] = s["FFM / Ёғсиз масса (кг)"] / (h / 100) ** 2
    d["rl"] = ll / lu
    seg = s["Segmental Lean Mass / Сегментал ёғсиз масса"]
    p = {
        k: pd.to_numeric(seg.str.extract(k + r":\s*([0-9.]+)\s*kg")[0])
        for k in ["Right Arm", "Left Arm", "Right Leg", "Left Leg"]
    }
    d["rm"] = (p["Right Leg"] + p["Left Leg"]) / (p["Right Arm"] + p["Left Arm"])
    cols = ["q", "ffmi", "rl", "rm"]
    assert d[cols].notna().all().all() and (d[cols] > 0).all().all()
    g = d.groupby(["sex", "band"])
    assert len(g) == 16
    z = (d[cols] - g[cols].transform("mean")) / g[cols].transform("std")
    out = {
        "schema_version": 1,
        "reference_version": "JIZ2038_MASTER_SUYOMI_SMMI_candidate_v1",
        "status": "research_candidate_pending_author_release",
        "source_sha256": hashlib.sha256(Path(path).read_bytes()).hexdigest(),
        "n": len(d),
        "age_completed_months_min": 36,
        "age_completed_months_max": 80,
        "actual_max_age_months": float(s["Age (months)"].max()),
        "reference_fit_uses_all_2038": True,
        "bia_height_eligible_n": int((h >= 95).sum()),
        "minimum_query_height_cm_pending_protocol": 95,
        "std_ddof": 1,
        "quantile_method": "linear",
        "strata": [],
        "indices": {},
    }
    for (sex, band), x in g:
        out["strata"].append(
            {
                "sex": sex,
                "band_from_month": int(band),
                "band_to_completed_month": int(band + 5),
                "n": len(x),
                "features": {
                    k: {"mean": float(x[k].mean()), "sd": float(x[k].std(ddof=1))}
                    for k in cols
                },
            }
        )
    for name, book, a, b, chapter in [
        ("suyomi", "СУЁМИ", "q", "ffmi", [-1.290, 0.037, 1.245]),
        ("smmi", "СММИ", "rl", "rm", [-1.300, -0.005, 1.256]),
    ]:
        diff = z[a] - z[b]
        sd = float(diff.std(ddof=1))
        v = diff / sd
        assert (v.round(3) == s[book]).all()
        qq = v.quantile([0.1, 0.5, 0.9])
        out["indices"][name] = {
            "contrast": [a, b],
            "scale_sd": sd,
            "candidate_p10": float(qq.loc[0.1]),
            "candidate_p50": float(qq.loc[0.5]),
            "candidate_p90": float(qq.loc[0.9]),
            "chapter_p10_p50_p90_not_reconciled": chapter,
            "matching_workbook_rounded_3dp": int((v.round(3) == s[book]).sum()),
        }
    return out


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("master")
    p.add_argument("--out", default="reference_candidate.json")
    a = p.parse_args()
    Path(a.out).write_text(
        json.dumps(build(a.master), ensure_ascii=False, indent=2, allow_nan=False)
        + "\n",
        encoding="utf-8",
    )
