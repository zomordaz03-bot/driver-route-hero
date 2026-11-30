"""Suggest only the narrow, idempotent application-flag repairs."""
import argparse
from pathlib import Path
from security_policy import safe_manifest_repairs


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest", default="android/app/src/main/AndroidManifest.xml")
    args = parser.parse_args()
    path = Path(args.manifest)
    updated, fixes = safe_manifest_repairs(path.read_text())
    if fixes:
        path.write_text(updated)
    print("Safe application flag repairs:", ", ".join(fixes) if fixes else "none needed")


if __name__ == "__main__":
    main()