"""Runs every minute. Checks each active trip and sends one alert when risk is confirmed."""
import os
import time
import traceback

import core
import live
import sources
import store as stores


def message(trip, result):
    second, names = sources.TIMETABLE["second"]["train"], sources.TIMETABLE["names"]
    hub, end = names[sources.TIMETABLE["hub"]], names[sources.TIMETABLE["destination"]]
    replay = trip["night"] != "live"
    about = f"REPLAY of a real night, {trip['date']}. Not a live train." if replay else \
        f"Live reports for {trip['date']}. Confirm with station information."
    lines = [about, "",
             f"You are likely to miss {second} from {hub} at {core.clock(result['departure'])}.",
             f"Chance you make it: {result['chanceText']}.",
             f"Last report: {result['last']['name']} at {core.clock(result['last']['arrived'])}, "
             f"{max(0, result['last']['late'])} min late.", "", f"Later trains to {end} (seats not checked):"]
    lines += [f"- {b['train']}, leaves {hub} {core.clock(b['depart'])}"
              f"{' next day' if b['depart'] >= core.DAY else ''}" for b in result["backups"]]
    return f"Agli Train: {second} at risk{' (replay)' if replay else ''}", "\n".join(lines)


def moments(trip, real, run):
    """(minute, result) for each moment to judge."""
    if trip["night"] == "live":
        now = live.minute(trip["date"], real)
        return [(now, live.look(trip, now, run))]
    # The replay clock can jump past several reports between runs, so judge each one as it appeared.
    now = sources.replay_now(trip, real)
    times = sorted({*sources.report_times(trip["night"], trip["checked"], now), now})
    return [(t, sources.look(trip, t)) for t in times]


def check(store, trip, notify, real, run=None):
    for moment, result in moments(trip, real, run):
        latch, alert = core.step(trip["latch"], result)
        if alert:
            key = result["last"]["stop"]
            entry = {"at": moment, "chance": result["chance"], "reason": result["reason"], "emailed": trip["email"]}
            # shortcut: a crash between claim and send loses that email, add a retry queue if that matters.
            if store.claim_alert(trip, key, entry) and trip["email"]:
                try:
                    notify(*message(trip, result))
                except Exception:
                    store.release_alert(trip["id"], key)
                    raise
        trip = {**trip, "latch": latch, "checked": moment}
    # A failed save means the passenger changed the trip meanwhile. The next run picks it up.
    if store.update(trip) and moment >= result["departure"]:
        store.stop_watching(trip["id"])


def run(store, notify, real):
    failed = 0
    trips = [t for t in map(store.get, store.active()) if t]
    if any(t["night"] == "live" and t["date"] == live.today(real) for t in trips):
        live.poll(store, live.today(real), real)
    live.forget(store, real)
    run_tonight = store.get_live()
    for trip in trips:
        try:
            check(store, trip, notify, real, run_tonight)
        except Exception:  # one broken trip must not stop the others
            failed += 1
            traceback.print_exc()
    store.set_last_run(real)
    return {"failed": failed}


def handler(event, context):
    import boto3

    def send(subject, body):
        boto3.client("sns").publish(TopicArn=os.environ["TOPIC"], Subject=subject, Message=body)

    return run(stores.from_environment(), send, time.time())
