"""Shared order of calculated columns in admin and researcher XLSX reports."""

from services.morphology_indices import MORPHOLOGY_EXPORT_KEYS
from services.morphology_indices import text as morphology_text
from utils.i18n_export import get_admin_headers

XLSX_CALCULATED_COLUMN_KEYS = [
    "shoulder_ratio", "thigh_ratio", "bmi", "bmi_category", "somatotype",
    "ideal_weight", "weight_diff", "weight_range", "fat_percent", "fat_mass",
    "ffm", "muscle_mass", "visceral_fat", "phase_angle",
    "segmental_lean_mass", "segmental_fat_mass", "bmr", "bone_mass",
    *MORPHOLOGY_EXPORT_KEYS, "tbw_percent",
]

# Researcher stores BMI and somatotype under different internal field names.
# Put researcher-only columns before the shared block so both reports end
# with the same calculated metrics and morphology provenance, through TBW. Do not infer this
# order from calculation dictionaries or the import template.
RESEARCH_XLSX_FIELD_ALIASES = {
    "bmi": "tvi",
    "somatotype": "morphological_type",
}
RESEARCH_XLSX_CALCULATED_COLUMN_KEYS = (
    "z_h", "z_w", "z_bmi", "z_body_length", "centile", "corridor", "acm_percent",
    *(RESEARCH_XLSX_FIELD_ALIASES.get(key, key) for key in XLSX_CALCULATED_COLUMN_KEYS),
)


def get_calculated_xlsx_headers(lang):
    """Use the admin report's labels for the same metrics in both reports."""
    admin = get_admin_headers(lang)
    positions = {
        "shoulder_ratio": 21, "thigh_ratio": 23, "bmi": 11,
        "bmi_category": 12, "somatotype": 13, "ideal_weight": 14,
        "weight_diff": 15, "weight_range": 16,
    }
    labels = {key: admin[position] for key, position in positions.items()}
    labels.update({
        "tbw_percent": "TBW (%)",
        "fat_percent": "PBF / Ёғ (%)",
        "fat_mass": "Fat mass / Ёғ (кг)",
        "ffm": "FFM / Ёғсиз масса (кг)",
        "muscle_mass": "SMM / Скелет мушак массаси (кг)",
        "visceral_fat": "Visceral Fat / Висцерал ёғ",
        "phase_angle": "Phase Angle / Фаза бурчаги (°)",
        "segmental_lean_mass": "Segmental Lean Mass / Сегментал ёғсиз масса",
        "segmental_fat_mass": "Segmental Fat Mass / Сегментал ёғ массаси",
        "bmr": "BMR (ккал/кун)",
        "bone_mass": "Mineral/Bone mass / Суяк массаси (кг)",

    })
    labels.update({key: key.replace("_", " ") for key in MORPHOLOGY_EXPORT_KEYS})
    labels.update({key: morphology_text(lang)[key] for key in ("suyomi", "smmi")})
    return {key: labels[key] for key in XLSX_CALCULATED_COLUMN_KEYS}
