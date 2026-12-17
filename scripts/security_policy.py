"""Small, testable policy for the periodic Android audit."""
from datetime import date
import re

ANCHOR = date(2026, 11, 30)


def scan_due(day: date) -> bool:
    return day >= ANCHOR and (day - ANCHOR).days % 3 == 0


def safe_manifest_repairs(source: str) -> tuple[str, list[str]]:
    """Only harden explicitly unsafe application flags, never permissions."""
    match = re.search(r"<application\b[^>]*>", source)
    if not match:
        raise ValueError("Application element missing")
    tag = match.group()
    fixes = []
    for flag in ("allowBackup", "fullBackupContent", "debuggable", "usesCleartextTraffic"):
        pattern = rf'(android:{flag}\s*=\s*)([\"\'])true\2'
        updated, count = re.subn(pattern, rf'\g<1>"false"', tag)
        if count:
            fixes.append(flag)
            tag = updated
    return source[:match.start()] + tag + source[match.end():], fixes


def report_counts(report: dict) -> dict[str, int]:
    """Count known sections only; never publish scanner descriptions or secrets."""
    counts = {"high": 0, "warning": 0, "info": 0, "secure": 0, "unknown": 0}
    code = report.get("code_analysis", {})
    findings = code.get("findings", {}) if isinstance(code, dict) else {}
    items = list(findings.values()) if isinstance(findings, dict) else []
    manifest = report.get("manifest_analysis", {})
    if isinstance(manifest, dict):
        entries = manifest.get("manifest_findings", [])
        if isinstance(entries, list):
            items.extend(entries)
    for item in items:
        if not isinstance(item, dict):
            continue
        metadata = item.get("metadata", {})
        severity = item.get("severity") or (metadata.get("severity") if isinstance(metadata, dict) else None)
        name = str(severity).lower()
        name = {"critical": "high", "medium": "warning", "low": "info"}.get(name, name)
        counts[name if name in counts else "unknown"] += 1
    return counts

def review_rules(report: dict) -> list[str]:
    """Rule identifiers of high/unknown findings only (no descriptions, paths or values)."""
    out: list[str] = []
    code = report.get("code_analysis", {})
    findings = code.get("findings", {}) if isinstance(code, dict) else {}
    pairs = list(findings.items()) if isinstance(findings, dict) else []
    manifest = report.get("manifest_analysis", {})
    entries = manifest.get("manifest_findings", []) if isinstance(manifest, dict) else []
    if isinstance(entries, list):
        pairs += [(e.get("rule") or e.get("title") or "manifest", e) for e in entries if isinstance(e, dict)]
    for rule, item in pairs:
        if not isinstance(item, dict):
            continue
        metadata = item.get("metadata", {})
        severity = str(item.get("severity") or (metadata.get("severity") if isinstance(metadata, dict) else "")).lower()
        severity = {"critical": "high"}.get(severity, severity)
        if severity in ("high", "warning", "info", "secure", "medium", "low"):
            if severity != "high":
                continue
        rid = re.sub(r"[^A-Za-z0-9_.:-]", "_", str(rule))[:80]
        out.append(f"{severity or 'unknown'}: {rid}")
    return sorted(set(out))[:40]
