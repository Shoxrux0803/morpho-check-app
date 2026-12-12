"""Read-only models for historical regression checks; never used by active analysis."""

import re


def is_archived_index_setting(key):
    return bool(re.search(r"(?:^|_)(?:hmai|mii|adi|mcri)(?:_|-|$)", str(key), re.I))
