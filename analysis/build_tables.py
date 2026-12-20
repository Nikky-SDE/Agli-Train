"""Turn public run history into the small JSON files the app ships with.

Run: python3 analysis/build_tables.py   (downloads missing CSVs into data_raw/)
Source: huggingface.co/datasets/yadavsaurabh/indian-railways-runs (GPL-3.0)
"""
import collections
import csv
import json
import pathlib
import urllib.request
from datetime import datetime

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW, OUT = ROOT / "data_raw", ROOT / "backend" / "data"
URL = "https://huggingface.co/datasets/yadavsaurabh/indian-railways-runs/resolve/main/trains/%s.csv"
FIRST, SECOND, BACKUPS = "12003", "20156", ("12920", "12416")
HUB, DESTINATION = "NDLS", "INDB"
STOPS = ["CNB", "PHD", "ETW", "TDL", "ALJN", "GZB", HUB]
NAMES = {"CNB": "Kanpur", "PHD": "Phaphund", "ETW": "Etawah", "TDL": "Tundla", "ALJN": "Aligarh",
         "GZB": "Ghaziabad", "NDLS": "New Delhi", "INDB": "Indore"}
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


def minutes(day, date, clock):
    """Minutes after midnight on the day the train started, or None if blank."""
    if not date or not clock:
        return None
    gap = datetime.strptime(f"{date} {clock}", "%d %b %Y %H:%M") - datetime.strptime(day, "%Y-%m-%d")
    return round(gap.total_seconds() / 60)


def observed(history):
    """{date: {stop: (arrived, reported)}}. Unreported rows hold the timetable, not a sighting."""
    out = collections.defaultdict(dict)
    for r in history:
        arrived = minutes(r["date"], r["act_arrival_date"], r["act_arrival"])
        if r["reported"] != "1" or r["station_code"] not in STOPS or arrived is None:
            continue
        seen = datetime.fromisoformat(r["reported_at"]).replace(tzinfo=None)
        seen = (seen - datetime.strptime(r["date"], "%Y-%m-%d")).total_seconds() / 60
        out[r["date"]].setdefault(r["station_code"], (arrived, max(arrived, round(seen))))
    return out


def latest_run(history, codes):
    """Timetable rows of the newest run, plus the platform most often listed at each stop."""
    day = max(r["date"] for r in history)
    platforms = collections.defaultdict(collections.Counter)
    for r in history:
        if r["platform"]:
            platforms[r["station_code"]][r["platform"]] += 1
    return {r["station_code"]: {
        "arrive": minutes(day, r["sch_arrival_date"], r["sch_arrival"]),
        "depart": minutes(day, r["sch_departure_date"], r["sch_departure"]),
        "platform": max(platforms[r["station_code"]], key=platforms[r["station_code"]].get, default=None),
    } for r in history if r["date"] == day and r["station_code"] in codes}


def main():
    first = rows(FIRST)
    seen = observed(first)
    growth = {d: {s: t[0] for s, t in sorted(n.items(), key=lambda x: STOPS.index(x[0]))}
              for d, n in sorted(seen.items()) if HUB in n and len(n) > 1}
    second = {"train": SECOND, "stops": latest_run(rows(SECOND), (HUB, DESTINATION))}
    backups = [{"train": t, "stops": latest_run(rows(t), (HUB, DESTINATION))} for t in BACKUPS]
    timetable = {"order": STOPS, "names": NAMES, "hub": HUB, "destination": DESTINATION,
                 "first": {"train": FIRST, "stops": latest_run(first, STOPS)},
                 "second": second, "backups": backups}
    nights = {k: {"date": d, "reports": {s: {"arrived": seen[d][s][0], "reported": seen[d][s][1]}
                                         for s in STOPS if s in seen[d]}} for k, d in REPLAYS.items()}
    OUT.mkdir(parents=True, exist_ok=True)
    for name, data in (("growth", growth), ("timetable", timetable), ("nights", nights)):
        (OUT / f"{name}.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"{len(growth)} nights with an observed {HUB} arrival")


if __name__ == "__main__":
    main()
