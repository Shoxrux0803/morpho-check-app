"""Unchanged WHO LMS interpolation and recorded-sex normalization."""

import json
import math
from pathlib import Path

MODEL = json.loads(
    (Path(__file__).resolve().parents[1] / "data/growth_reference.json").read_text(
        encoding="utf-8-sig"
    )
)
MODEL_VERSION = "supplied_v6_WHO_LMS"
_LMS = {(r["indicator"], r["sex"], r["month"]): r for r in MODEL["who_lms_source_rows"]}


def number(value):
    if value is None or isinstance(value, bool):
        return None
    try:
        result = float(value)
    except (TypeError, ValueError, OverflowError):
        return None
    return result if math.isfinite(result) else None


def normalize_sex(value):
    value = str(value or "").strip().lower()
    mapped = {str(key).lower(): sex for key, sex in MODEL["sex_map"].items()}.get(
        value, value
    )
    return {
        "erkak": "male",
        "ayol": "female",
        "o'g'il": "male",
        "ogil": "male",
        "qiz": "female",
        "m": "male",
        "f": "female",
        "ўғиллар": "male",
        "ўғил бола": "male",
        "ўғил болалар": "male",
        "эркак": "male",
        "o'g'illar": "male",
        "ogillar": "male",
        "o'g'il bola": "male",
        "ogil bola": "male",
        "қизлар": "female",
        "қиз бола": "female",
        "қиз болалар": "female",
        "аёл": "female",
        "qizlar": "female",
        "qiz bola": "female",
        "мальчик": "male",
        "мальчики": "male",
        "девочка": "female",
        "девочки": "female",
    }.get(str(mapped).strip().lower(), str(mapped).strip().lower())


def who_z(indicator, value, sex, age_months):
    """Interpolate LMS first; restrict only WAZ/BAZ beyond +/-3 SD."""
    value, age = number(value), number(age_months)
    if value is None or value <= 0 or age is None or not 30 <= age <= 90:
        return None
    lo, hi = math.floor(age), math.ceil(age)
    a, b = (
        _LMS.get((indicator, normalize_sex(sex), lo)),
        _LMS.get((indicator, normalize_sex(sex), hi)),
    )
    if a is None or b is None:
        return None
    power, m, s = (a[k] + (age - lo) * (b[k] - a[k]) for k in ("L", "M", "S"))
    z = (
        math.log(value / m) / s
        if power == 0
        else math.expm1(power * math.log(value / m)) / (power * s)
    )
    if indicator in {"WFA", "BFA"} and abs(z) > 3:

        def measurement(sd):
            return (
                m * math.exp(s * sd)
                if power == 0
                else m * (1 + power * s * sd) ** (1 / power)
            )

        if z > 3:
            z = 3 + (value - measurement(3)) / (measurement(3) - measurement(2))
        else:
            z = -3 + (value - measurement(-3)) / (measurement(-2) - measurement(-3))
    return z
