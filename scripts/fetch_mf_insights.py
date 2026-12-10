"""Fetch Vrid's public AMFI monthly data feeds for the SIP and MF tracker."""

import json
import os
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "src" / "data" / "mfInsightsData.json"
FEEDS = {
    "overall": "https://storage.googleapis.com/vrid-12.appspot.com/data/amfi_overall_data.json",
    "categories": "https://storage.googleapis.com/vrid-12.appspot.com/data/amfi_category_data.json",
}


def fetch_json(url):
    request = Request(url, headers={"User-Agent": "Strategy-Tool-MF-Tracker/1.0"})
    with urlopen(request, timeout=30) as response:
        return json.loads(response.read().decode("utf-8"))


def validate(name, payload):
    monthly = payload.get("monthly") if isinstance(payload, dict) else None
    if not isinstance(monthly, list) or len(monthly) < 24:
        raise ValueError(f"{name} feed has fewer than 24 monthly observations")
    if not all(isinstance(row, dict) and row.get("month") for row in monthly):
        raise ValueError(f"{name} feed contains a malformed monthly observation")
    return payload


def main():
    data = {
        name: validate(name, fetch_json(url))
        for name, url in FEEDS.items()
    }
    data["source"] = "https://vrid.in/mutual_fund_insights"
    data["fetchedAt"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    fd, temporary = tempfile.mkstemp(dir=OUTPUT.parent, prefix="mf-insights-")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as stream:
            json.dump(data, stream, ensure_ascii=False, separators=(",", ":"))
            stream.write("\n")
        os.replace(temporary, OUTPUT)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)
    print(
        f"Updated {OUTPUT.relative_to(ROOT)} with "
        f"{len(data['overall']['monthly'])} months and "
        f"{len(data['categories']['monthly'])} category months"
    )


if __name__ == "__main__":
    main()
