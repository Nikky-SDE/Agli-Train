# Agli Train: project writeup

On winter nights in north India, a late first train can cost you your second one. Railway apps tell you how late a train is now. They do not tell you whether you will still make your connection, or when to stop hoping and plan for a later train.

Agli Train answers that for any two trains with enough public records. Take 12003 from Lucknow into New Delhi, then 20156 to Indore: 12003 arrived too late for a 15 minute change on 17 of 31 nights in January 2024.

**What it does.** Enter two train numbers. The app reads their run history, finds where you can change, and shows how often past winter nights would have let you make it. It also names the earliest departure that would give a 90% chance, so you can book a safer train. Then it can watch the trip. The passenger sees the chance of making the second train, the last station report and its age, a time to decide by, and the next train. If the connection is at risk, one email goes out.

**The hard part is when to speak.** A report from Kanpur leaves hours of uncertainty. A report from Ghaziabad leaves minutes. Agli Train looks at what past winter nights did from the same station and shows that whole range. When reports stop, it says "Lost contact" instead of inventing a number.

**A page you can read at a glance.** Behind the numbers stands a 3D rail yard built from the records. Every past winter night is one coach, parked at the time the train came in: blue if you would have made the change, orange if not. The fog thickens as your chance falls, and the signal turns amber or red. The page works in English and Hindi.

**Does it work?** We tested the alert rule on the 12003 and 20156 connection only: set on one winter, tried on the next. It caught 8 of 9 missed connections with 1 false alarm in 79 other nights. A plain "under 10 minutes spare" rule caught all 9 with 20 false alarms. A simple rule tuned to this route did about as well as ours, so our claim is a clear, honest picture for the passenger, not a better predictor.

**How AWS is used.** EventBridge Scheduler wakes a Lambda function every minute. It checks each trip in DynamoDB and sends alerts through SNS. Conditional writes make sure a repeated run cannot send a second email. The page is on Amplify and talks to a second Lambda function through API Gateway.

**What we learned.** Our first count of missed nights was too high, because the data measured delay against an old timetable and listed some dates twice. Checking the clock times fixed it. Testing also showed that feeds often skip a station, so silence alone is not a good reason to alarm someone.

**Live or replay.** It can follow tonight's trains through the RailCore API, within its free daily limit, or replay a real past night so the full story can be seen at any hour.

**Next.** Testing the rule on more connections, later trains for every pair, and station names in Hindi.

Built with Python, React, TypeScript and React Three Fiber.
