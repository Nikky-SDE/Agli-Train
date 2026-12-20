"use strict";
const $ = id => document.getElementById(id);
const DAY = 1440, BIN = 10;
const ICONS = { "On track": "✓", "Tight": "!", "At risk": "✕", "Disrupted": "✕", "Lost contact": "?", "Departed": "–" };
let tripId = null, timer = null, newest = 0;

const clock = m => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

function make(tag, text, className) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (className) el.className = className;
  return el;
}

function problem(text) {
  $("problem").textContent = text || "";
  $("problem").hidden = !text;
}

async function call(method, path, body) {
  let reply;
  try {
    reply = await fetch(window.API_BASE + path, {
      method, body: body && JSON.stringify(body), headers: body && { "content-type": "application/json" },
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new Error("Cannot reach the server. Check your connection.");
  }
  const data = await reply.json().catch(() => ({}));
  if (!reply.ok) throw Object.assign(new Error(data.error || data.message || "Something went wrong. Try again."), { status: reply.status });
  return data;
}

function leave(text) {
  clearTimeout(timer);
  newest++;
  tripId = null;
  history.replaceState(null, "", location.pathname);
  $("trip").hidden = true;
  $("start").hidden = false;
  problem(text);
}

// Every read and change goes through here, so a slow old answer never replaces a newer one.
async function refresh(method = "GET", body) {
  clearTimeout(timer);
  const mine = ++newest;
  let wait = 3000;
  try {
    const trip = await call(method, `/trips/${tripId}`, body);
    if (mine !== newest) return;
    problem();
    $("trip").classList.remove("stale");
    show(trip);
    if (trip.mode === "live") wait = 20000;
    if (trip.state === "Departed") {
      // The watcher runs once a minute, so its last alert can arrive after the clock stops.
      if (Date.now() - (refresh.ended ??= Date.now()) > 120000) return;
      wait = 10000;
    }
  } catch (error) {
    if (mine !== newest) return;
    if (error.status === 404) return leave("This trip has ended. Start a new one.");
    problem(`${error.message} The times below may be old.`);
    $("trip").classList.add("stale");
    wait = 5000;
  }
  timer = setTimeout(refresh, wait);
}

function open(trip) {
  tripId = trip.tripId;
  refresh.ended = undefined;
  history.replaceState(null, "", `#${tripId}`);
  show(trip);
  timer = setTimeout(refresh, 3000);
}

function show(t) {
  $("start").hidden = true;
  $("trip").hidden = false;
  $("date").textContent = new Date(`${t.night}T00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const live = t.mode === "live";
  $("kind").textContent = live ? "Live reports" : "Replay of a real night";
  $("about").textContent = live ? "From RailCore. Confirm with the station." : "Not a live train.";
  $("pace").textContent = !live ? ", one minute passes each second." : t.checkedAt === null ? ". Not checked yet." : `. Last checked ${clock(t.checkedAt)}.`;
  $("clock").textContent = clock(t.now);
  $("skip").hidden = live;
  $("skip").disabled = t.state === "Departed";
  $("change-now").value = t.change;
  $("platforms").textContent = `Usually platform ${t.platforms[0]} to platform ${t.platforms[1]}. Check the station boards.`;

  $("answer").dataset.state = t.state;
  $("icon").textContent = ICONS[t.state];
  if ($("state-name").textContent !== t.state) $("state-name").textContent = t.state;
  $("chance").hidden = $("chance-label").hidden = t.chance === null;
  $("chance").textContent = t.chanceText && t.chanceText[0].toUpperCase() + t.chanceText.slice(1);
  $("chance-label").textContent = `chance you make ${t.second} at ${clock(t.departure)}`;
  $("reason").textContent = t.reason;

  const late = t.last && (t.last.late > 0 ? `${t.last.late} min late` : "on time");
  $("last").textContent = t.last ? `${t.last.name}, ${late}, ${t.now - t.last.arrived} min ago` : "None yet";
  $("decide").textContent = t.decideBy === null ? "No time to give" : t.decideBy <= t.now ? "Now" : clock(t.decideBy);
  const next = t.backups[0];
  $("backup").textContent = next
    ? `${next.train}, ${clock(next.depart)}${next.depart >= DAY ? " next day" : ""}. Seats not checked.` : "None found";

  $("route").replaceChildren(...t.route.map(stop => {
    const seen = stop.arrived !== null, li = make("li", null, seen ? "seen" : "");
    const behind = stop.arrived - stop.due;
    li.append(make("span", stop.name), make("span", seen
      ? `${clock(stop.arrived)}, ${behind > 0 ? `${behind} min late` : "on time"}` : `Due ${clock(stop.due)}, no report`));
    return li;
  }));

  $("spread").hidden = !t.arrivals || t.arrivals.length < 2;
  if (!$("spread").hidden) drawSpread(t);

  $("alerts").replaceChildren(...(t.alerts.length ? t.alerts.map(a =>
    make("li", `${clock(a.at)}: ${t.second} at risk. ${a.emailed ? "Email sent." : "Shown here only, no email."}`))
    : [make("li", "None so far.")]));
}

function drawSpread(t) {
  const times = t.arrivals, change = t.changeMinutes;
  // The colour split uses the middle of the change-time range. The chance itself uses the whole range.
  const typical = Math.round((change[0] + change[change.length - 1]) / 2);
  const cutoff = t.departure - typical;
  const first = Math.floor((times[0] - cutoff - 1) / BIN), last = Math.max(4, Math.min(9, Math.floor((times[times.length - 1] - cutoff - 1) / BIN)));
  const bins = [];
  for (let i = Math.min(first, -5); i <= last; i++) bins.push({ from: cutoff + i * BIN + 1, late: i >= 0, count: 0 });
  for (const time of times) bins[Math.min(bins.length - 1, Math.floor((time - bins[0].from) / BIN))].count++;
  const open = times[times.length - 1] >= bins[bins.length - 1].from + BIN;
  bins.forEach((b, i) => b.name = open && i === bins.length - 1 ? `${clock(b.from)} or later` : `${clock(b.from)} to ${clock(b.from + BIN - 1)}`);

  $("spread-text").textContent = `Most of ${times.length} past nights point to ${clock(t.spread[0])} to ${clock(t.spread[2])}. ` +
    `Arrive by ${clock(cutoff)} to have ${typical} minutes to change.`;
  const top = Math.max(...bins.map(b => b.count));
  // A redraw every few seconds must not throw keyboard users off the column they are reading.
  const held = document.activeElement?.parentElement === $("chart") ? document.activeElement.dataset.from : null;
  const columns = bins.map((b, i) => {
    const column = make("div", null, "bin"), bar = make("i", null, b.late ? "late" : "made");
    const text = `${b.name}: ${b.count} of ${times.length} past nights`;
    bar.style.height = `${b.count / top * 100}%`;
    column.append(bar);
    if (open && i === bins.length - 1) column.append(make("span", "later"));
    else if (i % 3 === 0 && i < bins.length - 2) column.append(make("span", clock(b.from - 1)));
    column.dataset.from = b.from;
    column.tabIndex = 0;
    column.setAttribute("role", "img");
    column.setAttribute("aria-label", text);
    column.onpointerenter = column.onfocus = () => $("readout").textContent = text;
    return column;
  });
  const line = make("div");
  line.id = "leaves";
  line.style.left = `${(t.departure + 1 - bins[0].from) / (bins.length * BIN) * 100}%`;
  line.append(make("b", `${t.second} leaves ${clock(t.departure)}`));
  $("chart").replaceChildren(...columns, line);
  if (held) columns.find(c => c.dataset.from === held)?.focus();

  $("bins").replaceChildren(...bins.filter(b => b.count).map(b => {
    const row = make("tr");
    row.append(make("td", b.name), make("td", b.count), make("td", b.late ? "Too late" : "Enough time"));
    return row;
  }));
}

$("start").onsubmit = async event => {
  event.preventDefault();
  const button = event.target.querySelector("button");
  button.disabled = true;
  button.textContent = "Starting…";
  try {
    const trip = await call("POST", "/trips", {
      night: $("night").value, change: event.target.elements.change.value, alertCode: $("code").value.trim(),
    });
    problem();
    open(trip);
  } catch (error) {
    problem(error.message);
  }
  button.disabled = false;
  button.textContent = "Watch this trip";
};
$("skip").onclick = () => refresh("PATCH", { skip: 30 });
$("change-now").onchange = event => refresh("PATCH", { change: event.target.value });
$("stop").onclick = async () => {
  clearTimeout(timer);
  newest++;
  try {
    await call("DELETE", `/trips/${tripId}`);
    leave();
  } catch (error) {
    if (error.status === 404) return leave();
    problem(error.message);
    timer = setTimeout(refresh, 3000);
  }
};

call("GET", "/health").then(health => {
  if (!health.live) return;
  const option = make("option", "Tonight, live");
  option.value = "live";
  $("night").prepend(option);
  $("night").value = "live";
}).catch(() => {}); // replay still works, and starting a trip reports any real problem

if (/^#[\w-]{16}$/.test(location.hash)) {
  tripId = location.hash.slice(1);
  $("start").hidden = true;
  refresh();
}
