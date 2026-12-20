# Agli Train

**Will you catch your next train?** Agli Train ("next train" in Hindi) shows a passenger the chance of making a connection, how fresh the evidence is, when to decide, and which later train to take. It sends one email when the connection is at risk.

Built for the WeMakeDevs x AWS Winter Hacks, on the "Fog Mode" idea.

## The problem

Train 12003 from Lucknow is due at New Delhi at 22:35. Train 20156 to Indore leaves at 23:25. In public records from September 2023 to July 2025, 12003 arrived after 23:10, too late for a 15 minute change:

| | December to February | Other months |
|---|---|---|
| Nights observed | 178 | 493 |
| Too late for 20156 | **32 (18%)** | 39 (8%) |

In January 2024 it was 17 nights of 31. The next direct train in our list leaves almost a day later.

## How it decides

There is no trained model and no AI service. The app counts what happened on real past winter nights.

1. Take the last reported station and time.
2. Add how long each past winter night took from there. This gives a spread of possible arrivals.
3. If the next station should have reported by now, drop the nights that no longer fit. With fewer than 10 left, say "Lost contact" and show no percentage.
4. The chance is the share of arrival and change-time combinations that reach the second train.
5. Email once when the chance falls below 25%, and only on the strength of a real station report. Feeds often skip a station, so silence alone changes the screen but sends nothing.

A replay uses only nights before the one being replayed.

## Live and replay

- **Tonight, live** follows tonight's 12003 and 20156 through the [RailCore API](https://railcore.tech/docs). The watcher asks every 10 minutes, only while somebody is watching, and at most 80 times a day. One set of requests serves every passenger. If the feed stops answering for 25 minutes, the page says "Lost contact".
- **Replay** plays a real past night at one minute per second, so the whole story can be seen at any hour.

## Does it work?

The rule was set on winter 2023–24 and tested on winter 2024–25 (88 nights, 9 missed connections, 15 minute change, 20156 on time).

| Rule | Misses caught | False alarms |
|---|---|---|
| Agli Train | 8 of 9 | 1 of 79 |
| Alert when under 10 minutes spare | 9 of 9 | 20 of 79 |
| Same rule, tuned to this route | 8 of 9 | 3 of 79 |

Nine misses is a small test, and a tuned simple rule alerts about as well. We do not claim to beat it. We ran the test winter twice: after the first run we stopped alerting on silence alone, which changed false alarms from 2 to 1.

Reproduce it with `python3 analysis/backtest.py`.

## AWS

```
EventBridge Scheduler (1 min) -> Watcher Lambda -> DynamoDB
                                        |-> SNS email, once per alert
                                        |<- RailCore API, live reports
Amplify (page) -> API Gateway -> API Lambda -> DynamoDB
```

Conditional writes in DynamoDB mean a repeated run sends one email, not two.

## Run it on a laptop

Needs Python 3.11 or newer and nothing else.

```
python3 local_server.py                  # open http://localhost:8000
python3 -m unittest discover -s tests
```

Emails are printed in the terminal. The local alert code is `local`.

For live trains, create a free RailCore key and put `RAILCORE_KEY=...` in a file named `.env`. Git ignores that file.

## Deploy to AWS

Open CloudShell in `ap-south-1`, clone this repository and run:

```
./deploy.sh
```

It asks for an email address and an optional RailCore key, then prints the page address and an alert code. Only trips started with that code send email. Click the confirmation link AWS sends. If the very first deploy fails, run `sam delete --stack-name agli-train --region ap-south-1` before trying again. The same command removes everything afterwards.

## Limits

- One connection only. Live reports come from a third party and can be late, missing or wrong. Confirm with the station.
- The history is from winter nights, so live chances are meant for December to February.
- History comes from a third party and covers few winters.
- We have no record of when 20156 really left New Delhi, so we assume it was on time.
- Change times are our estimates, not measurements.
- Delays are winter delays from any cause. We do not claim fog caused them.
- Later trains come from the timetable. Seats are not checked.

## Credits

- Live reports: [RailCore](https://railcore.tech), free plan, for evaluation and personal projects. RailCore is not affiliated with Indian Railways.
- Run history: [yadavsaurabh/indian-railways-runs](https://huggingface.co/datasets/yadavsaurabh/indian-railways-runs), GPL-3.0. This project uses the same licence.
