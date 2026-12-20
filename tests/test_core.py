import pathlib
import sys
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "backend"), str(ROOT / "analysis")]
import build_tables
import core

STOPS = ["A", "B", "HUB"]
# Twenty nights: 60 minutes to B, then 40 to 59 minutes to the hub.
NIGHTS = [{"A": 0, "B": 60, "HUB": 100 + i} for i in range(20)]


class Arrivals(unittest.TestCase):
    def test_shifts_past_nights_to_the_last_report(self):
        self.assertEqual(min(core.possible_arrivals(NIGHTS, STOPS, {"A": 10}, 10)), 110)

    def test_silence_drops_nights_that_no_longer_fit(self):
        slow = [{"A": 0, "B": 60 + i, "HUB": 100 + i} for i in range(20)]
        self.assertEqual(len(core.possible_arrivals(slow, STOPS, {"A": 0}, 80)), 15)

    def test_long_silence_is_lost_contact(self):
        self.assertIsNone(core.possible_arrivals(NIGHTS, STOPS, {"A": 0}, 200))
        self.assertIsNone(core.possible_arrivals(NIGHTS, STOPS, {}, 0))

    def test_observed_arrival_is_certain(self):
        self.assertEqual(core.possible_arrivals([], STOPS, {"HUB": 105}, 106), [105])

    def test_chance_counts_every_combination(self):
        self.assertEqual(core.chance([100, 110], 120, [10, 20]), 0.75)

    def test_history_excludes_the_replay_night_and_other_seasons(self):
        growth = {"2024-01-01": 1, "2024-06-01": 2, "2024-12-31": 3, "2025-01-01": 4}
        self.assertEqual(core.winter_before(growth, "2024-12-31"), [1])


class Tables(unittest.TestCase):
    def test_minutes_pass_midnight(self):
        self.assertEqual(build_tables.minutes("2024-01-14", "15 Jan 2024", "00:57"), 1497)
        self.assertIsNone(build_tables.minutes("2024-01-14", "", ""))

    def test_unreported_timetable_row_is_ignored(self):
        row = {"date": "2024-01-14", "station_code": "NDLS", "act_arrival_date": "15 Jan 2024",
               "act_arrival": "12:24", "reported": "1", "reported_at": "2024-01-15T12:31:45+05:30"}
        blank = {**row, "act_arrival_date": "14 Jan 2024", "act_arrival": "22:35", "reported": "0", "reported_at": ""}
        self.assertEqual(build_tables.observed([blank, row])["2024-01-14"]["NDLS"], (2184, 2192))


if __name__ == "__main__":
    unittest.main()
