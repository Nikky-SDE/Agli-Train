"""Tonight's trains from the RailCore API. Only the watcher calls it, so one set of requests serves everybody."""
import json
import os
import urllib.request
from datetime import datetime, timedelta, timezone

import core
import sources

IST = timezone(timedelta(hours=5, minutes=30))
URL = "https://ir.railcore.tech/v1/trains/%s/live?date=%s"
FIRST, SECOND = sources.TIMETABLE["first"]["train"], sources.TIMETABLE["second"]["train"]
HUB = sources.TIMETABLE["hub"]
DAILY_CAP = 80  # the free plan allows 100 a day
EVERY, RETRY, STALE = 10, 2, 25  # minutes
KEEP_HOURS = 23  # RailCore's terms allow 24


def today(real):
    return datetime.fromtimestamp(real, IST).strftime("%Y-%m-%d")


def minute(date, real):
    """Minutes after midnight IST on `date`. Goes past 1440 the next day."""
    return int((real - datetime.fromisoformat(date).replace(tzinfo=IST).timestamp()) // 60)


def fetch(train, date):
    request = urllib.request.Request(URL % (train, date), headers={
        "X-RailCore-Key": os.environ["RAILCORE_KEY"], "User-Agent": "train-connection-app/1.0"})
    with urllib.request.urlopen(request, timeout=10) as reply:
        return json.load(reply)["data"]


def parse(data, train, date):
    """The few facts the rules need. Missing fields mean unknown, never on time."""
    if data["train_number"] != train or data["journey_date"] != date:
        raise ValueError("RailCore answered for another run")

    def at(text):
        return minute(date, datetime.fromisoformat(text).timestamp())

    stations = {s["station_code"]: s for s in data["stations"]}
    reports = {s: at(stations[s]["actual_arrival"]) for s in sources.TIMETABLE["order"]
               if stations.get(s, {}).get("actual_arrival")}
    cancelled = data["cancellation"]["status"]
    trouble = ("cancelled" if cancelled == "CANCELLED" or data["status"] == "CANCELLED" else
               "partly cancelled" if cancelled == "PARTIALLY_CANCELLED" else
               "diverted" if data["status"] == "DIVERTED" else None)
    left = stations.get(HUB, {}).get("actual_departure")
    return {"reports": reports, "disrupted": trouble, "left": at(left) if left else None,
            "moved": max(0, data.get("rescheduled_minutes") or 0)}


def departure(run):
    second = (run or {}).get("trains", {}).get(SECOND, {})
    if second.get("left") is not None:
        return second["left"]
    return sources.END + second.get("moved", 0)


def poll(store, date, real, get=fetch):
    """Ask RailCore when an answer is due. Failures keep the old answer and are tried again soon."""
    run = store.get_live()
    if not run or run["date"] != date:
        run = {"date": date, "calls": 0, "trains": {}}
    now, changed = minute(date, real), False
    if now < sources.START or now > departure(run):
        return
    for train in (FIRST, SECOND):
        old = run["trains"].get(train, {})
        # The second train matters most in its last hour. Before that, save requests.
        every = EVERY if train == FIRST or now >= departure(run) - 60 else 3 * EVERY
        due = old.get("next", 0)
        if real < due or run["calls"] >= DAILY_CAP:
            continue
        changed = True
        try:
            new = {**parse(get(train, date), train, date), "fetched": real, "next": real + every * 60 - 5}
            run["calls"] += 1
        except Exception as error:
            # The type only: request errors must not carry the key into logs.
            print(f"RailCore failed for {train}: {type(error).__name__} {getattr(error, 'code', '')}", flush=True)
            new = {**old, "next": real + RETRY * 60 - 5}
        run["trains"][train] = new
    if changed:
        store.set_live(run)


def forget(store, real):
    run = store.get_live()
    if run and real - max((t.get("fetched", 0) for t in run["trains"].values()), default=0) > KEEP_HOURS * 3600:
        store.clear_live()


def look(trip, now, run):
    run = run if run and run["date"] == trip["date"] else None
    trains = run["trains"] if run else {}
    first = trains.get(FIRST, {})
    heard = minute(trip["date"], first["fetched"]) if "fetched" in first else None
    lost = None
    if now < sources.START:
        heard = now
    elif heard is None:
        lost = "No live report yet. The first check takes up to two minutes."
    elif now - heard > STALE:
        lost = f"The live feed has not answered since {core.clock(heard)}. Check station information."
    trouble = next((f"{t} is {trains[t]['disrupted']}" for t in (FIRST, SECOND)
                    if trains.get(t, {}).get("disrupted")), None)
    past = core.winter_before(sources.GROWTH, trip["date"])
    result = core.assess(past, sources.TIMETABLE, first.get("reports", {}), now, trip["change"], trouble,
                         departure(run), heard, lost)
    return {**result, "checkedAt": heard if "fetched" in first else None}
