"""Validate optional device BIA JSON cells without estimating absent values."""

import json

from models.schemas import BodyCompositionInput


def parse_bia_import(value):
    if value is None or value == "":
        return None
    try:
        raw = json.loads(value) if isinstance(value, str) else value
        return BodyCompositionInput.model_validate(raw).model_dump(exclude_none=True)
    except (ValueError, TypeError) as exc:
        raise ValueError(
            "body_composition_raw: valid device BIA JSON is required"
        ) from exc
