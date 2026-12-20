"""Builds the tables for any two trains from public run history, when somebody asks for them.

Source: huggingface.co/datasets/yadavsaurabh/indian-railways-runs (GPL-3.0)
"""
import collections
import csv
import io
import json
import re
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime

import core
import sources

URL = "https://huggingface.co/datasets/yadavsaurabh/indian-railways-runs/resolve/main/%s/%s.csv"
NAMES = json.loads((sources.DATA / "stations.json").read_text())
MAX_BYTES = 40_000_000
MAX_STOPS = 8  # the last stops before the change carry the evidence that matters
MIN_WAIT = 10  # a shorter timetabled wait means the next day's train
GOOD_WAIT, LONG_WAIT = 20, 240
MAX_CARRY = 360  # minutes we are willing to carry a delay forward to an unrecorded stop
cache = {}


class Unknown(Exception):
    """The pair cannot be judged. The text is for the passenger."""


def minutes(day, date, clock):
    """Minutes after midnight on the day the train started, or None if blank."""
    if not date or not clock:
        return None
    gap = datetime.strptime(f"{date} {clock}", "%d %b %Y %H:%M") - datetime.strptime(day, "%Y-%m-%d")
    return round(gap.total_seconds() / 60)


def observed(history, stops):
    """{date: {stop: (arrived, reported)}}. Unreported rows hold the timetable, not a sighting."""
    out = collections.defaultdict(dict)
    for r in history:
        if r["reported"] != "1" or r["station_code"] not in stops:
            continue
        arrived = minutes(r["date"], r["act_arrival_date"], r["act_arrival"])
        if arrived is None:
            continue
        seen = datetime.fromisoformat(r["reported_at"]).replace(tzinfo=None)
        seen = (seen - datetime.strptime(r["date"], "%Y-%m-%d")).total_seconds() / 60
        out[r["date"]].setdefault(r["station_code"], (arrived, max(arrived, round(seen))))
    return out


def latest_run(history, codes=None):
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
    } for r in history if r["date"] == day and (r["station_code"] in codes if codes else r["halts_here"] == "1")}


def download(train):
    folder = "trains" if train[0] in "01234" else "trains_1"
    try:
        with urllib.request.urlopen(URL % (folder, train), timeout=12) as reply:
            raw = reply.read(MAX_BYTES + 1)
    except urllib.error.HTTPError as error:
        if error.code == 404:
            raise Unknown(f"We have no records for train {train}. Check the number.")
        raise Unknown("The history service did not answer. Try again in a minute.")
    except OSError:
        raise Unknown("The history service did not answer. Try again in a minute.")
    if len(raw) > MAX_BYTES:
        raise Unknown(f"Train {train} has too much history to read here.")
    # Old summers are not used. Dropping them while reading keeps memory small.
    rows = csv.DictReader(io.StringIO(raw.decode()))
    kept, newest = [], ""
    for r in rows:
        newest = max(newest, r["date"])
        if r["date"][5:7] in core.WINTER or r["date"] == newest:
            kept.append(r)
    if not kept:
        raise Unknown(f"We have no records for train {train}. Check the number.")
    return kept


def name(code):
    return NAMES.get(code, code)


def connection(first, second, hub):
    """(days between the two trains' start dates, wait) for the first catchable departure."""
    arrive, depart = first[hub]["arrive"], second[hub]["depart"]
    days = -((depart - arrive - MIN_WAIT) // core.DAY)
    return days, depart + days * core.DAY - arrive


def find_hubs(first, second):
    """Stations where the first train arrives and the second one goes on, best wait first."""
    begin, end = next(iter(first)), list(second)[-1]
    hubs = [s for s in first if s in second and s not in (begin, end)
            and first[s]["arrive"] is not None and second[s]["depart"] is not None]
    return sorted(hubs, key=lambda s: (connection(first, second, s)[1] < GOOD_WAIT, connection(first, second, s)[1]))


def on_todays_timetable(history, stops, plan, least=2):
    """Past winter nights as delays added to the current timetable, because timetables change over the years."""
    due = {}
    for r in history:
        if r["station_code"] in stops and r["reported"] == "1":
            due.setdefault((r["date"], r["station_code"]), minutes(r["date"], r["sch_arrival_date"], r["sch_arrival"]))
    growth, exact = {}, {}
    for date, night in sorted(observed(history, stops).items()):
        moved = {s: plan[s]["arrive"] - due[date, s] for s in night
                 if due[date, s] is not None and plan[s]["arrive"] is not None}
        if date[5:7] not in core.WINTER or stops[-1] not in moved or len(moved) < least:
            continue
        growth[date] = {s: night[s][0] + moved[s] for s in stops if s in moved}
        if not any(moved.values()):
            exact[date] = night
    return growth, exact


def carried(history, order, hub, plan):
    """Many trains have no recorded arrival at their last stop. Estimate it: the delay at the last recorded
    stop, carried forward unchanged. Returns (growth, stop) or None.
    """
    for stop in reversed(order[1:order.index(hub)]):
        if plan[stop]["arrive"] is None:
            continue
        gap = plan[hub]["arrive"] - plan[stop]["arrive"]
        if gap > MAX_CARRY:
            return None
        growth, _ = on_todays_timetable(history, [order[0], stop], plan, 1)
        if len(growth) >= core.MIN_NIGHTS:
            return {d: {hub: n[stop] + gap} for d, n in growth.items()}, stop
    return None


def pick_nights(growth, exact, stops, departure):
    """The newest missed and the newest caught night worth replaying."""
    out = {}
    for date in sorted(exact, reverse=True):
        night = exact[date]
        if len(night) < min(4, len(stops)) or len(core.winter_before(growth, date)) < core.MIN_NIGHTS:
            continue
        kind = "missed" if night[stops[-1]][0] + core.CHANGES["luggage"][1] > departure else "smooth"
        out.setdefault(kind, {"date": date, "reports": {
            s: {"arrived": night[s][0], "reported": night[s][1]} for s in stops if s in night}})
    return dict(sorted(out.items()))


def build(first, second, hub=None, get=download):
    if first == second:
        raise Unknown("Enter two different trains.")
    with ThreadPoolExecutor(2) as pool:
        a, b = pool.map(get, (first, second))
    plan_a, plan_b = latest_run(a), latest_run(b)
    hubs = find_hubs(plan_a, plan_b)
    if not hubs:
        raise Unknown(f"{first} and {second} share no station where you can change. Check the order of the trains.")
    if hub and hub not in hubs:
        raise Unknown(f"You cannot change from {first} to {second} at {name(hub)}.")
    order, estimate = list(plan_a), None
    # A recorded change beats an estimated one, unless the passenger would wait for hours.
    near = [h for h in hubs if connection(plan_a, plan_b, h)[1] <= LONG_WAIT]
    tries = [(hub, False), (hub, True)] if hub else [
        *((h, False) for h in near), *((h, e) for h in hubs for e in (False, True))]
    for hub, guess in tries:
        stops = [s for s in order[1:order.index(hub) + 1] if plan_a[s]["arrive"] is not None][-MAX_STOPS:]
        if guess:
            found = carried(a, order, hub, plan_a)
            if not found:
                continue
            (growth, stop), exact = found, {}
            estimate = {"stop": name(stop), "gap": plan_a[hub]["arrive"] - plan_a[stop]["arrive"]}
            break
        growth, exact = on_todays_timetable(a, stops, plan_a)
        if len(growth) >= core.MIN_NIGHTS and len(stops) > 1:
            break
    else:
        raise Unknown(f"Too few winter records of {first} to give honest odds for this change.")
    days, _ = connection(plan_a, plan_b, hub)
    end = list(plan_b)[-1]
    shifted = {s: {**plan_b[s], **{k: plan_b[s][k] + days * core.DAY for k in ("arrive", "depart")
                                  if plan_b[s][k] is not None}} for s in (hub, end)}
    timetable = {"order": stops, "names": {s: name(s) for s in {*stops, *hubs, end, order[0]}}, "hub": hub,
                 "origin": order[0], "destination": end, "asOf": max(r["date"] for r in a),
                 "first": {"train": first, "title": a[-1]["train_name"], "stops": {s: plan_a[s] for s in stops}},
                 "second": {"train": second, "title": b[-1]["train_name"], "days": days, "stops": shifted},
                 "backups": [], "hubs": hubs, "estimate": estimate}
    return {"id": f"{first}-{second}-{hub}", "timetable": timetable, "growth": growth,
            "nights": pick_nights(growth, exact, stops, shifted[hub]["depart"])}


def find(store, first, second, hub=None):
    demo = sources.DEMO["timetable"]
    if (first, second) == (demo["first"]["train"], demo["second"]["train"]) and hub in (None, demo["hub"]):
        return sources.DEMO
    key = f"{first}-{second}-{hub or ''}"
    pair = cache.get(key) or store.get_pair(key)
    if not pair:
        pair = build(first, second, hub)
        store.set_pair(key, pair)
        if key != pair["id"]:
            store.set_pair(pair["id"], pair)
    if len(cache) > 40:
        cache.clear()
    cache[key] = cache[pair["id"]] = pair
    return pair


def by_id(store, pair_id):
    if not isinstance(pair_id, str) or not re.fullmatch(r"\d{5}-\d{5}-[A-Z]{1,5}", pair_id):
        raise Unknown("Choose two trains first.")
    return find(store, *pair_id.split("-"))


def of(store, trip):
    return by_id(store, trip["pair"]) if "pair" in trip else sources.DEMO
