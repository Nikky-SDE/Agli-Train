import contextlib
import io
import json
import os
import pathlib
import sys
import unittest
from datetime import datetime
from unittest import mock

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "backend"))
import api
import live
import store as stores
import watcher

DATE = "2026-12-20"


def real(clock, day=20):
    return datetime.fromisoformat(f"2026-12-{day}T{clock}:00+05:30").timestamp()


def answer(train, arrivals=None, status="RUNNING", cancellation="NOT_CANCELLED", left=None, moved=0):
    """Shape taken from RailCore's documented example."""
    stations = [{"station_code": s, "actual_arrival": f"{DATE}T{c}:20+05:30"} for s, c in (arrivals or {}).items()]
    stations.append({"station_code": "ETW", "eta": f"{DATE}T18:30:00+05:30"})
    if left:
        stations.append({"station_code": "NDLS", "actual_departure": f"2026-12-{left}:00+05:30"})
    return {"train_number": train, "journey_date": DATE, "status": status, "rescheduled_minutes": moved,
            "cancellation": {"status": cancellation}, "stations": stations}


class Live(unittest.TestCase):
    def setUp(self):
        self.store, self.sent, self.asked = stores.MemoryStore(), [], []
        self.answers = {live.FIRST: answer(live.FIRST), live.SECOND: answer(live.SECOND, status="NOT_STARTED")}
        patch = mock.patch.dict(os.environ, LIVE="on", ALERT_CODE="right", RAILCORE_KEY="secret-key")
        patch.start()
        self.addCleanup(patch.stop)
        patch = mock.patch.object(live.poll, "__defaults__", (self.get,))
        patch.start()
        self.addCleanup(patch.stop)

    def get(self, train, date):
        self.asked.append(train)
        if isinstance(self.answers[train], Exception):
            raise self.answers[train]
        return self.answers[train]

    def call(self, method, path, when, body=None):
        event = {"rawPath": path, "body": json.dumps(body or {}), "requestContext": {"http": {"method": method}}}
        reply = api.respond(self.store, event, when)
        return reply["statusCode"], json.loads(reply["body"])

    def start(self, when):
        status, trip = self.call("POST", "/trips", when, {"night": "live", "change": "luggage", "alertCode": "right"})
        self.assertEqual(status, 201, trip)
        return f"/trips/{trip['tripId']}"

    def watch(self, when):
        with contextlib.redirect_stdout(io.StringIO()) as log:
            self.assertEqual(watcher.run(self.store, lambda *m: self.sent.append(m), when), {"failed": 0})
        return log.getvalue()

    def test_late_train_sends_one_live_email(self):
        path = self.start(real("16:40"))
        self.assertEqual(self.call("GET", path, real("16:40"))[1]["state"], "Lost contact")
        self.watch(real("16:41"))
        self.assertEqual(self.call("GET", path, real("16:42"))[1]["last"], None)
        self.answers[live.FIRST] = answer(live.FIRST, {"CNB": "18:40"})
        for m in range(42, 60):
            self.watch(real(f"18:{m}"))
        trip = self.call("GET", path, real("18:59"))[1]
        self.assertEqual((trip["mode"], trip["state"], trip["last"]["arrived"]), ("live", "At risk", 1120))
        self.assertEqual(len(self.sent), 1)
        self.assertNotIn("replay", " ".join(self.sent[0]).lower())

    def test_requests_stay_under_the_cap_for_a_whole_evening(self):
        self.start(real("10:00"))
        for minute in range(600, 1430):
            self.watch(real("00:00") + minute * 60)
        self.assertTrue(40 < len(self.asked) < live.DAILY_CAP, len(self.asked))
        self.assertEqual(self.store.active(), [])

    def test_nobody_watching_means_no_requests(self):
        self.watch(real("18:00"))
        self.assertEqual(self.asked, [])

    def test_feed_failure_becomes_lost_contact_and_hides_the_key(self):
        self.answers[live.FIRST] = answer(live.FIRST, {"CNB": "16:50"})
        path = self.start(real("16:55"))
        self.watch(real("16:56"))
        self.assertEqual(self.call("GET", path, real("16:57"))[1]["state"], "On track")
        self.answers[live.FIRST] = OSError("secret-key")
        self.assertNotIn("secret-key", self.watch(real("17:07")))
        self.assertEqual(self.call("GET", path, real("17:08"))[1]["state"], "On track")
        late = self.call("GET", path, real("17:25"))[1]
        self.assertEqual((late["state"], late["chance"]), ("Lost contact", None))

    def test_silence_is_judged_at_the_time_of_the_last_check(self):
        self.answers[live.FIRST] = answer(live.FIRST, {"CNB": "16:50"})
        path = self.start(real("16:55"))
        self.watch(real("18:00"))
        first = self.call("GET", path, real("18:00"))[1]["chance"]
        self.assertEqual(self.call("GET", path, real("18:15"))[1]["chance"], first)

    def test_cancelled_or_diverted(self):
        path = self.start(real("17:00"))
        self.answers[live.SECOND] = answer(live.SECOND, status="CANCELLED", cancellation="CANCELLED")
        self.watch(real("17:01"))
        trip = self.call("GET", path, real("17:02"))[1]
        self.assertEqual(trip["state"], "Disrupted")
        self.assertIn("20156 is cancelled", trip["reason"])

    def test_late_second_train_moves_the_deadline_past_midnight(self):
        path = self.start(real("22:00"))
        self.answers[live.SECOND] = answer(live.SECOND, status="NOT_STARTED", moved=60)
        self.watch(real("22:01"))
        self.assertEqual(self.call("GET", path, real("22:02"))[1]["departure"], 1405 + 60)
        self.assertEqual(live.parse(answer(live.SECOND, left="21T00:10"), live.SECOND, DATE)["left"], 1450)

    def test_wrong_run_is_refused(self):
        with self.assertRaises(ValueError):
            live.parse({**answer(live.FIRST), "journey_date": "2026-12-19"}, live.FIRST, DATE)

    def test_limits_of_a_live_trip(self):
        path = self.start(real("17:00"))
        self.assertEqual(self.call("PATCH", path, real("17:00"), {"skip": 30})[0], 400)
        body = {"night": "live", "change": "quick"}
        self.assertEqual(self.call("POST", "/trips", real("23:30"), body)[0], 409)
        os.environ["LIVE"] = ""
        self.assertEqual(self.call("POST", "/trips", real("17:00"), body)[0], 400)

    def test_live_data_is_deleted_within_a_day(self):
        self.start(real("17:00"))
        self.watch(real("17:01"))
        self.assertIsNotNone(self.store.get_live())
        self.watch(real("17:00", day=21))
        self.assertIsNone(self.store.get_live())


if __name__ == "__main__":
    unittest.main()
