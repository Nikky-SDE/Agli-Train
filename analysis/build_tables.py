"""Turn public run history into the small JSON files the app ships with.

Run: python3 analysis/build_tables.py   (downloads missing CSVs into data_raw/)
Source: huggingface.co/datasets/yadavsaurabh/indian-railways-runs (GPL-3.0)
"""
import csv
import json
import pathlib
import sys
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))
from pairs import latest_run, observed

RAW, OUT = ROOT / "data_raw", ROOT / "backend" / "data"
URL = "https://huggingface.co/datasets/yadavsaurabh/indian-railways-runs/resolve/main/trains/%s.csv"
FIRST, SECOND, BACKUPS = "12003", "20156", ("12920", "12416")
HUB, DESTINATION = "NDLS", "INDB"
STOPS = ["CNB", "PHD", "ETW", "TDL", "ALJN", "GZB", HUB]
NAMES = {"CNB": "Kanpur", "PHD": "Phaphund", "ETW": "Etawah", "TDL": "Tundla", "ALJN": "Aligarh",
         "GZB": "Ghaziabad", "LJN": "Lucknow Junction", "NDLS": "New Delhi", "INDB": "Indore"}
REPLAYS = {"smooth": "2025-02-10", "missed": "2023-12-31", "gap": "2024-01-03"}


def rows(train):
    path = RAW / f"{train}.csv"
    if not path.exists():
        RAW.mkdir(exist_ok=True)
        part = path.with_suffix(".part")  # an interrupted download must not look complete
        urllib.request.urlretrieve(URL % train, part)
        part.rename(path)
    with path.open(newline="") as f:
        return list(csv.DictReader(f))


def main():
    first = rows(FIRST)
    seen = observed(first, STOPS)
    growth = {d: {s: t[0] for s, t in sorted(n.items(), key=lambda x: STOPS.index(x[0]))}
              for d, n in sorted(seen.items()) if HUB in n and len(n) > 1}
    second = {"train": SECOND, "title": "Indore Superfast", "stops": latest_run(rows(SECOND), (HUB, DESTINATION))}
    backups = [{"train": t, "stops": latest_run(rows(t), (HUB, DESTINATION))} for t in BACKUPS]
    timetable = {"order": STOPS, "names": NAMES, "hub": HUB, "destination": DESTINATION, "origin": "LJN",
                 "asOf": max(seen),
                 "first": {"train": FIRST, "title": "Swarn Shatabdi", "stops": latest_run(first, STOPS)},
                 "second": second, "backups": backups}
    nights = {k: {"date": d, "reports": {s: {"arrived": seen[d][s][0], "reported": seen[d][s][1]}
                                         for s in STOPS if s in seen[d]}} for k, d in REPLAYS.items()}
    OUT.mkdir(parents=True, exist_ok=True)
    for name, data in (("growth", growth), ("timetable", timetable), ("nights", nights)):
        (OUT / f"{name}.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"{len(growth)} nights with an observed {HUB} arrival")


if __name__ == "__main__":
    main()
