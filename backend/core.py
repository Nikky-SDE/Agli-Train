"""Connection risk rules. Times are minutes after midnight on the day train A starts."""

WINTER = ("12", "01", "02")
REPORT_LAG = 15  # 95% of stop reports appear within 13 minutes of arrival
MIN_NIGHTS = 10


def winter_before(growth, date):
    """Past winter nights only, so a replay never sees its own outcome."""
    return [n for d, n in growth.items() if d < date and d[5:7] in WINTER]


def possible_arrivals(nights, stops, reports, now):
    """Arrival times at the last stop, one per past night that still fits. None means lost contact."""
    known = [s for s in stops if s in reports]
    if not known:
        return None
    last, end = known[-1], stops[-1]
    if last == end:
        return [reports[end]]
    ahead = stops[stops.index(last) + 1:]
    arrivals = []
    for night in nights:
        if last not in night or end not in night:
            continue
        shift = reports[last] - night[last]
        # Silence counts: drop nights where a later stop would have reported by now.
        if all(night[s] + shift + REPORT_LAG >= now for s in ahead if s in night):
            arrivals.append(night[end] + shift)
    return arrivals if len(arrivals) >= MIN_NIGHTS else None


def chance(arrivals, departure, changes):
    """Share of arrival and change-time combinations that reach train B in time."""
    made = sum(a + c <= departure for a in arrivals for c in changes)
    return made / (len(arrivals) * len(changes))
