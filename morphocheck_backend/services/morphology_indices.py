"""Signed research contrasts. Never infer BIA inputs or reuse clinical risk bins."""

import hashlib
import json
import math
import os
from pathlib import Path

from services.growth_reference import normalize_sex, number

DATA = Path(__file__).resolve().parents[1] / "data"
REFERENCE_BYTES = (DATA / "morphology_reference_candidate.json").read_bytes()
REFERENCE = json.loads(REFERENCE_BYTES)
REFERENCE_SHA256 = hashlib.sha256(REFERENCE_BYTES).hexdigest()
if (
    REFERENCE_SHA256
    != "ff26962e559f401d101a4039ead020fa7c586409f29318f310df69e2a6f9c7ea"
):
    raise ValueError("Morphology candidate digest changed without a model release")
MODEL_VERSION = "MORPHOLOGY_SUYOMI_SMMI_v1"
REFERENCE_VERSION = REFERENCE["reference_version"]
LABELS = json.loads((DATA / "morphology_labels.json").read_text(encoding="utf-8"))


def validate_reference(ref):
    if ref["schema_version"] != 1 or ref["n"] != 2038 or ref["std_ddof"] != 1:
        raise ValueError("Invalid morphology reference metadata")
    expected = {(sex, band) for sex in ("M", "F") for band in range(36, 79, 6)}
    keys = [(s["sex"], s["band_from_month"]) for s in ref["strata"]]
    if (
        len(keys) != 16
        or set(keys) != expected
        or sum(s["n"] for s in ref["strata"]) != 2038
    ):
        raise ValueError("Invalid morphology reference strata")
    if len(ref["source_sha256"]) != 64 or any(
        c not in "0123456789abcdef" for c in ref["source_sha256"]
    ):
        raise ValueError("Invalid source digest")
    for row in ref["strata"]:
        for key in ("q", "ffmi", "rl", "rm"):
            feature = row["features"][key]
            if number(feature["mean"]) is None or positive(feature["sd"]) is None:
                raise ValueError("Invalid feature reference")
    for key in ("suyomi", "smmi"):
        index = ref["indices"][key]
        if positive(index["scale_sd"]) is None or not all(
            number(index[f"candidate_p{p}"]) is not None for p in (10, 50, 90)
        ):
            raise ValueError("Invalid index reference")
        if not index["candidate_p10"] < index["candidate_p50"] < index["candidate_p90"]:
            raise ValueError("Unordered percentiles")


def positive(value):
    value = number(value)
    return value if value is not None and value > 0 else None


validate_reference(REFERENCE)
STRATA = {(r["sex"], r["band_from_month"]): r for r in REFERENCE["strata"]}


def text(lang="uz"):
    return LABELS.get(lang, LABELS["en"])


def category_for_score(value, p10, p90):
    if number(value) is None:
        return None
    return "below" if value < p10 else "above" if value > p90 else "within"


def reference_mode():
    environment = os.getenv("APP_ENV", os.getenv("ENVIRONMENT", "development")).lower()
    return (
        "disabled"
        if environment in {"production", "prod"}
        else os.getenv("MORPHOLOGY_REFERENCE_MODE", "research_candidate")
    )


def ratio(numerator, denominator):
    try:
        return number(numerator / denominator)
    except (ZeroDivisionError, OverflowError):
        return None


def calculate_morphology_indices(
    *,
    age_months=None,
    sex=None,
    height_cm=None,
    upper_arm_length_cm=None,
    forearm_length_cm=None,
    thigh_length_cm=None,
    calf_length_cm=None,
    ffm_kg=None,
    arm_right_lean_kg=None,
    arm_left_lean_kg=None,
    leg_right_lean_kg=None,
    leg_left_lean_kg=None,
    bia_source=None,
    provenance=None,
    region=None,
    reference=None,
    ffm_source=None,
    segmental_lean_source=None,
):
    ref = REFERENCE if reference is None else reference
    age, height = number(age_months), positive(height_cm)
    normalized = {"male": "M", "female": "F"}.get(normalize_sex(sex))
    band = 6 * math.floor(age / 6) if age is not None and 36 <= age < 81 else None
    result = {
        "model_version": MODEL_VERSION,
        "reference_version": ref.get("reference_version"),
        "reference_status": ref.get("status"),
        "reference_sha256": REFERENCE_SHA256,
        "source_sha256": ref.get("source_sha256"),
        "age_months": age,
        "age_band": {"from_month": band, "to_completed_month": band + 5}
        if band is not None
        else None,
        "sex": normalized,
        "region": region,
        "units": {
            "length": "cm",
            "mass": "kg",
            "ffmi": "kg/m²",
            "indices": "dimensionless",
        },
        "bia_source": bia_source,
        "provenance": provenance or {},
        "raw": dict.fromkeys(("lu", "ll", "q", "ffmi", "rl", "rm")),
        "standardized": dict.fromkeys(("q", "ffmi", "rl", "rm")),
    }
    common_reason = (
        None
        if reference_mode() == "research_candidate"
        else "reference_pending_author_release"
    )
    try:
        validate_reference(ref)
    except (ValueError, KeyError, TypeError):
        common_reason = "invalid_reference"
    if common_reason is None:
        if age is None or not 36 <= age < 81:
            common_reason = "age_outside_reference_36_80_completed_months"
        elif normalized is None:
            common_reason = "missing_or_invalid_reference_sex"
        elif height is None:
            common_reason = "missing_or_invalid_height_cm"
        elif height < ref["minimum_query_height_cm_pending_protocol"]:
            common_reason = "bia_height_below_95_cm"
    row = next(
        (
            r
            for r in ref.get("strata", [])
            if r.get("sex") == normalized and r.get("band_from_month") == band
        ),
        None,
    )
    lengths = list(
        map(
            positive,
            (upper_arm_length_cm, forearm_length_cm, thigh_length_cm, calf_length_cm),
        )
    )
    if all(v is not None for v in lengths) and height is not None:
        lu, ll = sum(lengths[:2]), sum(lengths[2:])
        result["raw"].update(
            lu=number(lu), ll=number(ll), q=ratio(lu + ll, height), rl=ratio(ll, lu)
        )
    else:
        common_reason = common_reason or "missing_or_invalid_segment_lengths_cm"
    measured_sources = {
        "measured",
        "device_measured",
        "device_derived",
        "imported_device",
    }
    provenance = provenance or {}
    provenance_ok = bia_source in measured_sources and all(
        isinstance(provenance.get(k), str) and provenance[k].strip()
        for k in ("device_model", "measurement_method", "measurement_date")
    )
    ffm = positive(ffm_kg)
    if ffm is not None and height is not None:
        try:
            result["raw"]["ffmi"] = ratio(ffm, (height / 100) ** 2)
        except OverflowError:
            result["raw"]["ffmi"] = None
    masses = list(
        map(
            positive,
            (arm_right_lean_kg, arm_left_lean_kg, leg_right_lean_kg, leg_left_lean_kg),
        )
    )
    if all(v is not None for v in masses):
        result["raw"]["rm"] = ratio(sum(masses[2:]), sum(masses[:2]))
    if any(v is not None and not math.isfinite(v) for v in result["raw"].values()):
        common_reason = common_reason or "nonfinite_derived_measurement"
        result["raw"] = {
            k: v if v is None or math.isfinite(v) else None
            for k, v in result["raw"].items()
        }
    for key, features in (("suyomi", ("q", "ffmi")), ("smmi", ("rl", "rm"))):
        spec = ref.get("indices", {}).get(key, {})
        metric = {
            "value": None,
            **{f"p{p}": number(spec.get(f"candidate_p{p}")) for p in (10, 50, 90)},
            "classification": None,
            "status": "unavailable",
            "reason": common_reason,
        }
        result[key] = metric
        if common_reason:
            continue
        input_source = ffm_source if key == "suyomi" else segmental_lean_source
        if not provenance_ok or (
            input_source is not None and input_source not in measured_sources
        ):
            metric["reason"] = "measured_bia_source_and_device_provenance_required"
            continue
        if any(result["raw"][f] is None for f in features):
            metric["reason"] = (
                "missing_or_invalid_ffm_kg"
                if key == "suyomi"
                else "missing_or_invalid_segmental_lean_kg"
            )
            continue
        if row is None:
            metric["reason"] = "unknown_reference_stratum"
            continue
        zs = []
        for feature in features:
            param = row["features"][feature]
            z = (result["raw"][feature] - param["mean"]) / param["sd"]
            result["standardized"][feature] = z
            zs.append(z)
        value = (zs[0] - zs[1]) / spec["scale_sd"]
        if not math.isfinite(value):
            metric["reason"] = "nonfinite_index"
            continue
        metric.update(
            value=value,
            classification=category_for_score(value, metric["p10"], metric["p90"]),
            status="available",
            reason=None,
        )
    return result


def morphology_from_measurements(
    *, age_months, sex, height_cm, measurements, bia=None, region=None
):
    """Single adapter for analysis, stored reports and research exports."""
    bia = bia or {}
    segments = bia.get("segmental_lean_mass") or {}
    result = calculate_morphology_indices(
        age_months=age_months,
        sex=sex,
        height_cm=height_cm,
        upper_arm_length_cm=measurements.get("shoulder_length"),
        forearm_length_cm=measurements.get(
            "arm_elbow_length", measurements.get("forearm_length")
        ),
        thigh_length_cm=measurements.get("thigh_length"),
        calf_length_cm=measurements.get("calf_length"),
        ffm_kg=bia.get("ffm_measured_kg"),
        arm_right_lean_kg=segments.get("right_arm"),
        arm_left_lean_kg=segments.get("left_arm"),
        leg_right_lean_kg=segments.get("right_leg"),
        leg_left_lean_kg=segments.get("left_leg"),
        bia_source=bia.get("source"),
        ffm_source=bia.get("ffm_source"),
        segmental_lean_source=bia.get("segmental_lean_source", segments.get("source")),
        provenance={
            k: bia.get(k)
            for k in (
                "device_model",
                "device_manufacturer",
                "measurement_date",
                "measurement_method",
                "operator",
                "device_serial_or_id",
            )
        },
        region=region,
    )
    if str(segments.get("unit", "kg")).strip().lower() != "kg":
        result["smmi"].update(
            value=None,
            classification=None,
            status="unavailable",
            reason="segmental_lean_unit_must_be_kg",
        )
    return result


def export_values(morphology):
    morphology = morphology or {}
    out = {
        "morphology_reference_version": morphology.get("reference_version"),
        "morphology_reference_status": morphology.get("reference_status"),
        "morphology_model_version": morphology.get("model_version"),
        "morphology_bia_source": morphology.get("bia_source"),
        "morphology_provenance": json.dumps(
            morphology.get("provenance", {}), ensure_ascii=False
        ),
        "morphology_age_months": morphology.get("age_months"),
        "morphology_age_band": json.dumps(morphology.get("age_band")),
        "morphology_reference_sex": morphology.get("sex"),
        "morphology_units": json.dumps(morphology.get("units", {}), ensure_ascii=False),
        "morphology_reference_sha256": morphology.get("reference_sha256"),
        "morphology_source_sha256": morphology.get("source_sha256"),
    }
    for key in ("suyomi", "smmi"):
        metric = morphology.get(key) or {}
        out[key] = metric.get("value")
        for field in ("classification", "status", "reason", "p10", "p50", "p90"):
            out[f"{key}_{field}"] = metric.get(field)
    for key in ("lu", "ll", "q", "ffmi", "rl", "rm"):
        out[f"morphology_{key}"] = (morphology.get("raw") or {}).get(key)
    return out


def report_rows(morphology, lang="uz"):
    labels = text(lang)
    rows = []
    for key in ("suyomi", "smmi"):
        metric = (morphology or {}).get(key) or {}
        value = metric.get("value")
        detail = labels.get(metric.get("classification"), labels["unavailable"])
        if metric.get("reason"):
            detail += f" ({metric['reason']})"
        if metric.get("p10") is not None:
            detail += " · " + " / ".join(
                f"P{p}={metric[f'p{p}']:.3f}" for p in (10, 50, 90)
            )
        rows.append((labels[key], f"{value:.3f}" if value is not None else "—", detail))
    return rows


def report_metadata(morphology, lang="uz"):
    morphology = morphology or {}
    provenance = morphology.get("provenance") or {}
    return [
        text(lang)["note"],
        " · ".join(
            str(morphology.get(key) or "—")
            for key in ("model_version", "reference_version", "reference_status")
        ),
        " · ".join(
            str(value)
            for value in (
                morphology.get("bia_source"),
                provenance.get("device_model"),
                provenance.get("measurement_date"),
                provenance.get("measurement_method"),
            )
            if value
        )
        or "—",
    ]


def legacy_unavailable():
    return {
        "reference_status": "legacy_record_without_morphology_snapshot",
        **{
            key: {
                "value": None,
                "classification": None,
                "status": "unavailable",
                "reason": "legacy_record",
            }
            for key in ("suyomi", "smmi")
        },
    }


def regional_summary(rows):
    """Descriptive statistics partitioned by reference; never a regional fit."""
    from statistics import mean, median, stdev

    groups = {}
    for region, snapshot in rows:
        if not isinstance(snapshot, dict) or not snapshot.get("reference_version"):
            continue
        for key in ("suyomi", "smmi"):
            metric = snapshot.get(key) or {}
            if (
                metric.get("status") != "available"
                or number(metric.get("value")) is None
            ):
                continue
            group = (region or "—", snapshot["reference_version"], key)
            groups.setdefault(group, []).append(metric["value"])
    return [
        {
            "region": region,
            "reference_version": version,
            "index": key,
            "n": len(values),
            "mean": mean(values),
            "median": median(values),
            "sd": stdev(values) if len(values) > 1 else None,
            "min": min(values),
            "max": max(values),
        }
        for (region, version, key), values in sorted(groups.items())
    ]


MORPHOLOGY_EXPORT_KEYS = [
    "suyomi",
    "smmi",
    "suyomi_classification",
    "smmi_classification",
    "suyomi_status",
    "smmi_status",
    "suyomi_reason",
    "smmi_reason",
    "suyomi_p10",
    "suyomi_p50",
    "suyomi_p90",
    "smmi_p10",
    "smmi_p50",
    "smmi_p90",
    "morphology_model_version",
    "morphology_reference_version",
    "morphology_reference_status",
    "morphology_bia_source",
    "morphology_provenance",
    "morphology_age_months",
    "morphology_age_band",
    "morphology_reference_sex",
    "morphology_units",
    "morphology_reference_sha256",
    "morphology_source_sha256",
    "morphology_lu",
    "morphology_ll",
    "morphology_q",
    "morphology_ffmi",
    "morphology_rl",
    "morphology_rm",
]
