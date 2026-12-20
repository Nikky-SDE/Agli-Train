"""Where train reports come from. Replay plays a real past night on a sped-up clock."""
import json
import pathlib

import core

DATA = pathlib.Path(__file__).parent / "data"
TIMETABLE, NIGHTS, GROWTH = (json.loads((DATA / f"{n}.json").read_text()) for n in ("timetable", "nights", "growth"))
START = 990  # replays begin at 16:30, just before Kanpur
SPEED = 60  # replay seconds per real second
END = TIMETABLE["second"]["stops"][TIMETABLE["hub"]]["depart"]


def replay_now(trip, real):
    return min(END, START + trip["skipped"] + int((real - trip["created"]) * SPEED / 60))


def reports_at(night, now):
    """{stop: arrival} for reports that had appeared by `now`."""
    return {s: r["arrived"] for s, r in NIGHTS[night]["reports"].items() if r["reported"] <= now}


def report_times(night, after, until):
    return sorted({r["reported"] for r in NIGHTS[night]["reports"].values() if after < r["reported"] <= until})


def look(trip, now):
    night = NIGHTS[trip["night"]]
    past = core.winter_before(GROWTH, night["date"])
    return core.assess(past, TIMETABLE, reports_at(trip["night"], now), now, trip["change"])
