from datetime import date
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
import threading
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from security_policy import scan_due, safe_manifest_repairs, report_counts
from mobsf_scan import ScanError, validate_url, write_summary, scan


class SecurityPolicyTests(unittest.TestCase):
    def test_every_three_days_across_month_boundary(self):
        self.assertTrue(scan_due(date(2026, 11, 30)))
        self.assertFalse(scan_due(date(2026, 12, 1)))
        self.assertFalse(scan_due(date(2026, 12, 2)))
        self.assertTrue(scan_due(date(2026, 12, 3)))
        self.assertTrue(scan_due(date(2027, 1, 2)))

    def test_repairs_only_explicit_application_flags(self):
        source = '<manifest><uses-permission android:name="android.permission.CAMERA"/><application android:allowBackup="true" android:debuggable="true" android:label="AHO"><activity android:exported="true"/></application></manifest>'
        fixed, names = safe_manifest_repairs(source)
        self.assertEqual(names, ["allowBackup", "debuggable"])
        self.assertIn('android:allowBackup="false"', fixed)
        self.assertIn('android:debuggable="false"', fixed)
        self.assertIn('android:exported="true"', fixed)
        self.assertIn('android.permission.CAMERA', fixed)
        self.assertEqual(safe_manifest_repairs(fixed), (fixed, []))

    def test_does_not_add_flags_or_change_resources(self):
        source = '<application android:fullBackupContent="@xml/policy" android:label="AHO"/>'
        self.assertEqual(safe_manifest_repairs(source), (source, []))

    def test_no_public_uploads_or_credential_urls(self):
        validate_url("http://127.0.0.1:8000")
        for url in ("https://mobsf.live", "http://user:password@localhost", "file:///tmp", "http://localhost?key=x"):
            with self.assertRaises(ScanError):
                validate_url(url)

    def test_summary_does_not_copy_scanner_content(self):
        report = {"code_analysis": {"findings": {"a": {"metadata": {"severity": "high"}, "description": "PRIVATE_FAKE_VALUE"}}}, "manifest_analysis": {"manifest_findings": [{"severity": "warning"}]}}
        self.assertEqual(report_counts(report)["high"], 1)
        with tempfile.TemporaryDirectory() as folder, patch.dict("os.environ", {}, clear=True):
            target = Path(folder) / "summary.md"
            write_summary(report, target)
            self.assertNotIn("PRIVATE_FAKE_VALUE", target.read_text())
            self.assertIn("| high | 1 |", target.read_text())

    def test_incomplete_scan_cannot_be_reported_clean(self):
        with self.assertRaises(ScanError):
            write_summary({}, Path("unused.md"))

    def test_upload_scan_report_flow_and_failure_do_not_replay(self):
        paths = []
        responses = [
            (200, {"hash": "a" * 32}),
            (200, {"status": "success"}),
            (200, {"code_analysis": {}, "manifest_analysis": {}}),
        ]
        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass
            def do_POST(self):
                self.rfile.read(int(self.headers.get("Content-Length", "0")))
                paths.append(self.path)
                status, body = responses.pop(0)
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps(body).encode())
        server = HTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with tempfile.TemporaryDirectory() as folder:
                apk = Path(folder) / "analysis.apk"
                apk.write_bytes(b"PK-local-test-fixture")
                base = f"http://127.0.0.1:{server.server_port}"
                report = scan(apk, base, "non-secret-local-test")
                self.assertEqual(paths, ["/api/v1/upload", "/api/v1/scan", "/api/v1/report_json"])
                self.assertIn("code_analysis", report)
                paths.clear()
                responses.extend([(403, {"error": "do not copy this body"})])
                with self.assertRaisesRegex(ScanError, "HTTP 403"):
                    scan(apk, base, "non-secret-local-test")
                self.assertEqual(paths, ["/api/v1/upload"])
        finally:
            server.shutdown()
            server.server_close()
            thread.join()


if __name__ == "__main__":
    unittest.main()