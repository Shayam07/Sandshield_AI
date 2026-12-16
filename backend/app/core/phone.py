"""Phone number helpers. Accepts common user input and returns E.164 format."""

import re


def normalize_phone(raw: str) -> str:
    """Turn '7629429484', '076294 29484' or '+91 76294 29484' into '+917629429484'."""
    value = (raw or "").strip()
    if not value:
        return ""
    compact = re.sub(r"[\s\-().]", "", value)
    if compact.startswith("+"):
        return "+" + re.sub(r"\D", "", compact)
    digits = re.sub(r"\D", "", compact)
    if not digits:
        return ""
    if len(digits) == 10:
        return "+91" + digits
    if len(digits) == 11 and digits.startswith("0"):
        return "+91" + digits[1:]
    if len(digits) == 12 and digits.startswith("91"):
        return "+" + digits
    return "+" + digits
