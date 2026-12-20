"""HTTP API: create, read, change and stop a watched trip."""
import base64
import hmac
import json
import os
import re
import secrets
import time

import core
import live
import sources
import store as stores


class Refused(Exception):
    def __init__(self, status, text):
        super().__init__(text)
        self.status, self.text = status, text


def read_body(event):
    raw = event.get("body") or "{}"
    try:
        if event.get("isBase64Encoded"):
            raw = base64.b64decode(raw).decode()
        body = json.loads(raw)
    except ValueError:
        raise Refused(400, "Body is not valid JSON")
    if not isinstance(body, dict):
        raise Refused(400, "Body must be a JSON object")
    return body


def choice(body, field, allowed):
    value = body.get(field)
    if not isinstance(value, str) or value not in allowed:
        raise Refused(400, f"{field} must be one of: {', '.join(allowed)}")
    return value


def view(store, trip, real):
    table, is_live = sources.TIMETABLE, trip["night"] == "live"
    if is_live:
        run = store.get_live()
        now = live.minute(trip["date"], real)
        result = live.look(trip, now, run)
        seen = run["trains"].get(live.FIRST, {}).get("reports", {}) if run and run["date"] == trip["date"] else {}
    else:
        now = sources.replay_now(trip, real)
        result, seen = sources.look(trip, now), sources.reports_at(trip["night"], now)
    route = [{"stop": s, "name": table["names"][s], "due": table["first"]["stops"][s]["arrive"],
              "arrived": seen.get(s)} for s in table["order"]]
    return {"tripId": trip["id"], "mode": "live" if is_live else "replay", "night": trip["date"],
            "change": trip["change"], "changeMinutes": core.CHANGES[trip["change"]], "email": trip["email"],
            "first": table["first"]["train"], "second": table["second"]["train"],
            "hub": table["names"][table["hub"]], "destination": table["names"][table["destination"]],
            "platforms": [table[t]["stops"][table["hub"]]["platform"] for t in ("first", "second")],
            "route": route, "alerts": store.alerts(trip["id"]), **result}


def create(store, body, real):
    night, change = choice(body, "night", [*sources.NIGHTS, "live"]), choice(body, "change", core.CHANGES)
    code, secret = body.get("alertCode") or "", os.environ.get("ALERT_CODE", "")
    if not isinstance(code, str):
        raise Refused(400, "alertCode must be text")
    if code and not (secret and hmac.compare_digest(code.encode(), secret.encode())):
        raise Refused(403, "That alert code is not right. Leave it empty to continue without email.")
    date = live.today(real) if night == "live" else sources.NIGHTS[night]["date"]
    if night == "live" and not os.environ.get("LIVE"):
        raise Refused(400, "Live reports are not set up here. Choose a replay night.")
    if night == "live" and live.minute(date, real) >= live.departure(None):
        raise Refused(409, "Tonight's train has left. Choose a replay night, or come back tomorrow.")
    trip = {"id": secrets.token_urlsafe(12), "night": night, "date": date, "change": change, "email": bool(code),
            "created": real, "skipped": 0, "checked": sources.START - 1, "latch": core.NEW_LATCH}
    store.create(trip)
    return trip


def change_trip(store, trip_id, body):
    if not body.keys() & {"change", "skip"}:
        raise Refused(400, "Send change or skip")
    new = choice(body, "change", core.CHANGES) if "change" in body else None
    skip = body.get("skip", 0)
    if type(skip) is not int or not 0 <= skip <= 60:
        raise Refused(400, "skip must be 0 to 60 minutes")
    for _ in range(5):  # the watcher may save at the same moment
        trip = store.get(trip_id)
        if not trip:
            raise Refused(404, "Trip not found")
        if skip and trip["night"] == "live":
            raise Refused(400, "A live trip cannot skip ahead")
        trip = {**trip, "change": new or trip["change"], "skipped": trip["skipped"] + skip}
        if store.update(trip):
            return trip
    raise Refused(409, "Trip is busy, try again")


def route(store, event, real):
    method, path = event["requestContext"]["http"]["method"], event["rawPath"].rstrip("/")
    if (method, path) == ("GET", "/health"):
        return 200, {"lastWatcherRun": store.get_last_run(), "live": bool(os.environ.get("LIVE"))}
    if (method, path) == ("POST", "/trips"):
        return 201, view(store, create(store, read_body(event), real), real)
    match = re.fullmatch(r"/trips/([\w-]{16})", path)
    if not match:
        raise Refused(404, "Not found")
    if method == "PATCH":
        return 200, view(store, change_trip(store, match[1], read_body(event)), real)
    trip = store.get(match[1])
    if not trip:
        raise Refused(404, "Trip not found")
    if method == "GET":
        return 200, view(store, trip, real)
    if method == "DELETE":
        store.delete(trip["id"])
        return 200, {"stopped": True}
    raise Refused(405, "Method not allowed")


def respond(store, event, real):
    try:
        status, body = route(store, event, real)
    except Refused as error:
        status, body = error.status, {"error": error.text}
    return {"statusCode": status, "body": json.dumps(body),
            "headers": {"content-type": "application/json", "cache-control": "no-store"}}


def handler(event, context):
    return respond(stores.from_environment(), event, time.time())
