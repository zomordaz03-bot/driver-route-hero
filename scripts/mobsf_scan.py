"""One bounded MobSF scan; loopback-only by default, no automatic HTTP replay."""
import argparse
import os
import re
from pathlib import Path
import sys
from urllib.parse import urlparse
import requests
from security_policy import report_counts, review_rules


class ScanError(Exception):
    pass


def validate_url(url: str):
    parsed = urlparse(url)
    if parsed.username or parsed.password or parsed.query or parsed.fragment:
        raise ScanError("Use a base URL without credentials or query parameters")
    if parsed.hostname not in ("localhost", "127.0.0.1", "::1"):
        # No APK ever leaves the private runner through this script.
        raise ScanError("This pipeline permits only a private loopback MobSF server")
    if parsed.scheme not in ("http", "https"):
        raise ScanError("Invalid MobSF protocol")


def post(session, base, path, **kwargs):
    try:
        response = session.post(base + path, timeout=(10, 900), allow_redirects=False, **kwargs)
    except requests.RequestException:
        raise ScanError("MobSF network failure; operation may already have started, no automatic retry") from None
    if response.status_code != 200:
        raise ScanError(f"MobSF returned HTTP {response.status_code}; response body withheld")
    try:
        result = response.json()
    except ValueError:
        raise ScanError("Invalid MobSF JSON response") from None
    if not isinstance(result, dict) or result.get("error"):
        raise ScanError("MobSF rejected the operation; response body withheld")
    return result


def scan(apk: Path, base: str, key: str) -> dict:
    validate_url(base)
    if not apk.is_file() or apk.suffix != ".apk":
        raise ScanError("Provide an existing APK")
    if not key:
        raise ScanError("MOBSF_API_KEY is not configured")
    with requests.Session() as session:
        session.trust_env = False
        session.headers["Authorization"] = key
        with apk.open("rb") as stream:
            uploaded = post(session, base, "/api/v1/upload", files={"file": (apk.name, stream, "application/octet-stream")})
        checksum = uploaded.get("hash")
        if not isinstance(checksum, str) or not re.fullmatch(r"[a-fA-F0-9]{32}", checksum):
            raise ScanError("MobSF did not return a valid scan identifier")
        post(session, base, "/api/v1/scan", data={"hash": checksum, "re_scan": "0"})
        return post(session, base, "/api/v1/report_json", data={"hash": checksum})


def write_summary(report: dict, destination: Path):
    if not isinstance(report.get("code_analysis"), dict) or not isinstance(report.get("manifest_analysis"), dict):
        raise ScanError("Incomplete report: code or manifest analysis missing")
    counts = report_counts(report)
    text = "\n".join([
        "# فحص AHO Driver الدوري", "",
        "فحص ثابت لنسخة أندرويد غير موقعة داخل بيئة خاصة؛ ليست نسخة متجر.",
        "لا يشمل JavaScript المنشور أو صلاحيات السيرفر أو اختبار الهاتف.", "",
        "| تصنيف الفاحص | العدد |", "|---|---:|",
        *[f"| {severity} | {count} |" for severity, count in counts.items()], "",
        "النتائج تحتاج مراجعة؛ وجود تحذير ليس إثبات استغلال أو رفض متجر.", "",
        "## قواعد الفاحص اللي محتاجة مراجعة (المعرّف بس)", "",
        *[f"- `{rule}`" for rule in review_rules(report)], "",
        "توقيع نسخة الفحص غير موجود عمدًا، ولا تُصلح صلاحيات الموقع أو الكاميرا تلقائيًا.",
        "الإصلاحات التلقائية تقتصر على أعلام التطبيق غير الآمنة في طلب مراجعة؛ لا دمج ولا نشر تلقائي.",
    ]) + "\n"
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(text)
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a") as output:
            output.write(text)
    print("MobSF scan completed; sanitized summary saved")
    print(text)
    return counts


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("apk", type=Path)
    parser.add_argument("--output", type=Path, default=Path("security-report/summary.md"))
    args = parser.parse_args()
    try:
        report = scan(args.apk, os.environ.get("MOBSF_URL", "http://127.0.0.1:8000").rstrip("/"), os.environ.get("MOBSF_API_KEY", ""))
        counts = write_summary(report, args.output)
        # Preserve summary before marking the run as requiring review.
        return 2 if counts["high"] or counts["unknown"] else 0
    except ScanError as error:
        print(str(error), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())