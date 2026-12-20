"use strict";
const $ = id => document.getElementById(id);
const DAY = 1440;
const ICONS = { "On track": "✓", "Tight": "!", "At risk": "×", "Disrupted": "×", "Lost contact": "?", "Departed": "–" };
const SIGNALS = { "On track": "go", "Tight": "care", "At risk": "stop", "Disrupted": "stop" };
const calm = matchMedia("(prefers-reduced-motion: reduce)");
let tripId = null, timer = null, newest = 0, pair = null;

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
      signal: AbortSignal.timeout(30000),
    });
  } catch {
    throw new Error("Cannot reach the server. Check your connection.");
  }
  const data = await reply.json().catch(() => ({}));
  if (!reply.ok) throw Object.assign(new Error(data.error || data.message || "Something went wrong. Try again."), { status: reply.status });
  return data;
}

// Tells scene.js what to show. The 3D scene may load later, or not at all.
function scene(state) {
  window.sceneState = state;
  dispatchEvent(new Event("scene"));
}

function view(name) {
  for (const id of ["start", "odds", "trip"]) $(id).hidden = id !== name;
  $("back").hidden = name === "start";
  $("spread").hidden = name === "start";
  if (name !== "start" && !$(name).contains($("spread"))) $(name).querySelector(".slot").append($("spread"));
}

// Counts up to a percentage. Screen readers get the final text at once.
function roll(el, text) {
  if (el.dataset.text === text) return;
  const from = parseInt(el.dataset.text?.match(/\d+/)) || 0, to = parseInt(text.match(/\d+/)), begin = performance.now();
  el.dataset.text = text;
  el.classList.toggle("long", text.length > 4);
  el.setAttribute("aria-label", text);
  el.setAttribute("role", "img");
  if (calm.matches || document.hidden) return void (el.textContent = text);
  const step = time => {
    if (el.dataset.text !== text) return;
    const done = Math.min(1, Math.max(0, (time - begin) / 900)), eased = 1 - (1 - done) ** 3;
    el.textContent = done === 1 ? text : `${Math.round(from + (to - from) * eased)}%`;
    if (done < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const capital = text => text[0].toUpperCase() + text.slice(1);
const day = date => new Date(`${date}T00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
// The middle of the change-time range splits the colours. The chance itself uses the whole range.
const middle = change => Math.round((change[0] + change[change.length - 1]) / 2);
const wait = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;

function leave(text) {
  clearTimeout(timer);
  newest++;
  tripId = pair = null;
  history.replaceState(null, "", location.pathname);
  scene(null);
  view("start");
  problem(text);
}

async function check(first, second, hub) {
  const button = $("check"), mine = ++newest;
  button.disabled = true;
  button.classList.add("busy");
  button.textContent = "Reading past winter nights…";
  problem();
  try {
    const odds = await call("GET", `/pairs/${first}/${second}${hub ? `/${hub}` : ""}`);
    if (mine !== newest) return;
    pair = odds;
    history.replaceState(null, "", `#${pair.pair}`);
    view("odds");
    showOdds(true);
    if (!hub) scrollTo(0, 0);
  } catch (error) {
    if (mine !== newest) return;
    problem(error.message);
    $("problem").scrollIntoView({ block: "center" });
  } finally {
    button.disabled = false;
    button.classList.remove("busy");
    button.textContent = "Check this connection";
  }
}

// The change time as the API wants it: a named range, or the passenger's own minutes. Null if not usable.
function chosen() {
  const value = document.querySelector("[name=change]:checked").value;
  return value !== "own" ? value : $("own").checkValidity() ? String(+$("own").value) : null;
}

function showOdds(grow) {
  $("own-row").hidden = document.querySelector("[name=change]:checked").value !== "own";
  if (!chosen()) return; // half-typed minutes: keep the last answer
  const p = pair, change = chosen(), chance = p.chances[change];
  $("odds-route").textContent = `${p.first.train}${p.first.from ? ` from ${p.first.from}` : ""} is due at ${p.hubName} at ${clock(p.first.arrive)}. ` +
    `${p.second.train} to ${p.second.to} leaves at ${clock(p.second.depart)}, ${wait(p.wait)} later.`;
  $("odds-label").textContent = "Chance you make the change on a winter night";
  roll($("odds-chance"), capital(chance.text));
  $("odds-text").textContent = `From ${p.nights} past nights, December to February.`;
  $("odds-note").textContent = p.estimate
    ? `This is an estimate. Arrivals of ${p.first.train} at ${p.hubName} are not recorded, so we carry its delay at ${p.estimate.stop} forward ${wait(p.estimate.gap)}. The real spread is wider, and we cannot replay or watch this one.`
    : `Timetable as of ${day(p.asOf)}. Check that both trains run on your date.`;
  $("odds-card").dataset.state = chance.value < .25 ? "At risk" : chance.value < .8 ? "Tight" : "On track";
  $("hub-row").hidden = p.hubs.length < 2;
  $("hub").replaceChildren(...p.hubs.map(h => Object.assign(make("option", h.name), { value: h.code, selected: h.code === p.hub })));
  const safe = Math.ceil(p.safe[change] / 5) * 5;
  $("safe").hidden = !!p.estimate; // an estimated spread is too narrow to advise on
  $("safe-text").textContent = p.safe[change] <= p.second.depart ? "This wait is long enough for a 90% chance."
    : `For a 90% chance, pick a train that leaves ${p.hubName} at ${clock(safe)} or later. That is ${wait(safe - p.first.arrive)} after ${p.first.train} is due.`;
  const live = p.live && { night: "live", text: p.live === today() ? "Watch tonight's trains live" : `Watch live, the train that left on ${day(p.live)}` };
  const nights = ["missed", "smooth", "gap"].flatMap(kind => p.replays.filter(r => r.night === kind)).map(r =>
    ({ night: r.night, text: `${day(r.date)}, ${{ missed: "missed", smooth: "caught", gap: "reports went silent" }[r.night]}` }));
  const start = (w, className) => {
    const button = make("button", w.text, className);
    button.type = "button";
    button.onclick = () => begin(w.night, button);
    return button;
  };
  const replays = make("div", null, "replays");
  replays.append(...nights.map(w => start(w, "quiet")));
  $("watch").replaceChildren(...(live ? [start(live)] : []),
    ...(nights.length ? [make("p", live ? "Or replay a real night" : "Replay a real night", "label"), replays] : []));
  $("code-row").hidden = !live && !nights.length;
  scene({ risk: 1 - chance.value, signal: SIGNALS[$("odds-card").dataset.state], board: [null, p.hubName.toUpperCase()] });
  const changes = p.changes[change], n = p.arrivals.length, tenth = Math.floor(n / 10);
  drawSpread({ first: p.first.train, second: p.second.train, departure: p.second.depart, arrivals: p.arrivals, changeMinutes: changes,
    spread: [p.arrivals[tenth], 0, p.arrivals[n - 1 - tenth]], grow });
  drawWall(p.second.depart - middle(changes), grow);
}

// One train coach per winter, one window per night.
function drawWall(cutoff, grow) {
  const p = pair, winters = new Map();
  for (const [date, arrived] of p.past) {
    const year = +date.slice(0, 4) - (date.slice(5, 7) !== "12"), late = arrived > cutoff;
    const lit = make("i", null, late ? "late" : "made");
    lit.dataset.night = `${day(date)}: arrived ${clock(arrived)}. ${late ? "Too late." : "Enough time."}`;
    if (!winters.has(year)) winters.set(year, []);
    winters.get(year).push(lit);
  }
  $("wall-text").textContent = `${p.past.filter(n => n[1] > cutoff).length} of ${p.past.length} winter nights were too late for ${p.second.train}.${p.estimate ? " Delays here are estimated." : ""}`;
  $("wall-readout").textContent = "Point at a window or tap it to see that night.";
  let n = 0;
  $("wall").replaceChildren(...[...winters].map(([year, nights]) => {
    const row = make("div", null, "winter"), coach = make("div", null, "coach");
    nights.forEach(lit => lit.style.setProperty("--n", n++));
    coach.append(...nights);
    row.append(make("p", `Winter ${year}–${String(year + 1).slice(2)}`), coach);
    return row;
  }));
  if (grow) {
    $("wall").classList.remove("lit");
    seen.observe($("wall"));
  }
}
const seen = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) return;
  $("wall").classList.add("lit");
  seen.disconnect();
}, { threshold: .2 });
$("wall").onpointerover = $("wall").onclick = event => {
  if (event.target.dataset.night) $("wall-readout").textContent = event.target.dataset.night;
};
$("share").onclick = async () => {
  if (!chosen()) return void $("own").reportValidity();
  const p = pair, change = chosen();
  const text = `${p.first.train}, then ${p.second.train} at ${p.hubName}: ${p.chances[change].text} chance of making the change on a winter night.`;
  const url = `${location.origin}${location.pathname}#${p.pair}`;
  try {
    if (navigator.share) return await navigator.share({ title: "Agli Train", text, url });
    await navigator.clipboard.writeText(`${text} ${url}`);
    $("share").textContent = "Link copied";
    setTimeout(() => $("share").textContent = "Share", 2000);
  } catch (error) {
    if (error.name !== "AbortError") prompt("Copy this link:", url); // closing the share sheet is not a failure
  }
};

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

async function begin(night, button) {
  if (!chosen()) return void $("own").reportValidity();
  button.disabled = true;
  try {
    const trip = await call("POST", "/trips", { pair: pair.pair, night, alertCode: $("code").value.trim(),
      change: chosen() });
    problem();
    open(trip);
    scrollTo(0, 0);
  } catch (error) {
    problem(error.message);
    $("problem").scrollIntoView({ block: "center" });
  }
  button.disabled = false;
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
  const opened = $("trip").hidden;
  view("trip");
  $("date").textContent = day(t.night);
  const live = t.mode === "live";
  $("kind").textContent = live ? "Live reports" : "Replay of a real night";
  $("about").textContent = live ? "From RailCore. Confirm with the station." : "Not a live train.";
  $("pace").textContent = !live ? " One minute passes each second." : t.checkedAt === null ? " Not checked yet." : ` Last checked ${clock(t.checkedAt)}.`;
  $("clock").textContent = clock(t.now);
  $("skip").hidden = live;
  $("skip").disabled = t.state === "Departed";
  const own = /^\d+$/.test(t.change);
  if (document.activeElement !== $("change-now") && document.activeElement !== $("own-now")) {
    $("change-now").value = own ? "own" : t.change;
    $("own-now-row").hidden = !own;
    if (own) $("own-now").value = t.change;
  }
  $("platforms").textContent = t.platforms.every(Boolean) ? `Usually platform ${t.platforms[0]} to platform ${t.platforms[1]}. Check the station boards.` : "Check the station boards for platforms.";

  $("answer").dataset.state = t.state;
  $("icon").textContent = ICONS[t.state];
  if ($("state-name").dataset.text !== t.state) $("state-name").dataset.text = $("state-name").textContent = t.state;
  $("chance").hidden = $("chance-label").hidden = t.chance === null;
  if (t.chanceText) roll($("chance"), capital(t.chanceText));
  $("change-hub").textContent = t.hub;
  $("route-train").textContent = t.first;
  const arrived = t.route[t.route.length - 1].arrived !== null;
  scene({ risk: t.chance === null ? 1 : 1 - t.chance, signal: SIGNALS[t.state] || "none", speed: t.state === "Departed" || arrived ? 0 : 24,
    board: [null, (t.last ? t.last.name : t.route[0].name).toUpperCase()] });
  $("chance-label").textContent = `chance you make ${t.second} at ${clock(t.departure)}`;
  $("reason").textContent = t.reason;

  const late = t.last && (t.last.late > 0 ? `${t.last.late} min late` : "on time");
  $("last").textContent = t.last ? `${t.last.name}, ${late}, ${t.now - t.last.arrived} min ago` : "None yet";
  $("decide").textContent = t.decideBy === null ? "No time to give" : t.decideBy <= t.now ? "Now" : clock(t.decideBy);
  const next = t.backups[0];
  $("backup").textContent = next
    ? `${next.train}, ${clock(next.depart)}${next.depart >= DAY ? " next day" : ""}. Seats not checked.` : "Not in our data. Check NTES.";

  $("route").replaceChildren(...t.route.map(stop => {
    const seen = stop.arrived !== null, li = make("li", null, seen ? `seen${t.last?.stop === stop.stop ? " here" : ""}` : "");
    const behind = stop.arrived - stop.due;
    li.append(make("span", stop.name), make("span", seen
      ? `${clock(stop.arrived)}, ${behind > 0 ? `${behind} min late` : "on time"}` : `Due ${clock(stop.due)}, no report`));
    return li;
  }));

  $("spread").hidden = !t.arrivals || t.arrivals.length < 2;
  if (!$("spread").hidden) drawSpread({ ...t, grow: opened });

  $("alerts").replaceChildren(...(t.alerts.length ? t.alerts.map(a =>
    make("li", `${clock(a.at)}: ${t.second} at risk. ${a.emailed ? "Email sent." : "Shown here only, no email."}`))
    : [make("li", "None so far.")]));
}

function drawSpread(t) {
  const times = t.arrivals, change = t.changeMinutes;
  const typical = middle(change);
  const cutoff = t.departure - typical;
  // Wider columns for long waits, and a few freak early nights share the first column.
  const early = times[Math.floor(times.length / 50)], BIN = [10, 20, 30, 60].find(size => (cutoff - early) / size <= 16) || 120;
  const first = Math.max(-18, Math.floor((early - cutoff - 1) / BIN)), last = Math.max(4, Math.min(9, Math.floor((times[times.length - 1] - cutoff - 1) / BIN)));
  const bins = [];
  for (let i = Math.min(first, -5); i <= last; i++) bins.push({ from: cutoff + i * BIN + 1, late: i >= 0, count: 0 });
  for (const time of times) bins[Math.max(0, Math.min(bins.length - 1, Math.floor((time - bins[0].from) / BIN)))].count++;
  const open = times[times.length - 1] >= bins[bins.length - 1].from + BIN;
  bins.forEach((b, i) => b.name = open && i === bins.length - 1 ? `${clock(b.from)} or later` : !i && times[0] < b.from ? `${clock(b.from + BIN - 1)} or earlier` : `${clock(b.from)} to ${clock(b.from + BIN - 1)}`);

  $("spread-title").textContent = `When ${t.first} may arrive`;
  $("spread-text").textContent = `Most of ${times.length} past nights point to ${clock(t.spread[0])} to ${clock(t.spread[2])}. ` +
    `Arrive by ${clock(cutoff)} to have ${typical} minutes to change.`;
  const top = Math.max(...bins.map(b => b.count));
  // A redraw every few seconds must not throw keyboard users off the column they are reading.
  const held = document.activeElement?.parentElement === $("chart") ? document.activeElement.dataset.from : null;
  const columns = bins.map((b, i) => {
    const column = make("div", null, "bin"), bar = make("i", null, b.late ? "late" : "made");
    column.style.setProperty("--n", i);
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
  $("chart").classList.toggle("grow", !!t.grow);
  if (t.grow) $("readout").textContent = "Tap or point at a column for its count.";
  $("chart").replaceChildren(...columns, line);
  if (held) columns.find(c => c.dataset.from === held)?.focus();

  $("bins").replaceChildren(...bins.filter(b => b.count).map(b => {
    const row = make("tr");
    row.append(make("td", b.name), make("td", b.count), make("td", b.late ? "Too late" : "Enough time"));
    return row;
  }));
}

$("start").onsubmit = event => {
  event.preventDefault();
  check($("train-a").value, $("train-b").value);
};
$("examples").onclick = event => {
  const button = event.target.closest("button");
  if (!button) return;
  [$("train-a").value, $("train-b").value] = button.dataset.pair.split(" ");
  check($("train-a").value, $("train-b").value);
};
$("hub").onchange = event => check(pair.first.train, pair.second.train, event.target.value);
for (const radio of document.querySelectorAll("[name=change]")) radio.onchange = () => showOdds(false);
$("own").oninput = () => showOdds(false);
$("back").onclick = () => leave();
$("skip").onclick = () => refresh("PATCH", { skip: 30 });
$("change-now").onchange = $("own-now").onchange = () => {
  const own = $("change-now").value === "own";
  $("own-now-row").hidden = !own;
  if (own && !$("own-now").reportValidity()) return;
  refresh("PATCH", { change: own ? String(+$("own-now").value) : $("change-now").value });
};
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

async function awsStrip() {
  if (!window.API_BASE) {
    $("aws-title").hidden = $("aws").hidden = true;
    return void ($("aws-check").textContent = "This copy runs on a laptop, without AWS.");
  }
  if (!document.hidden) {
    const health = await call("GET", "/health").catch(() => ({}));
    const ago = Math.max(0, Math.round(Date.now() / 1000 - health.lastWatcherRun));
    $("aws-check").textContent = !health.lastWatcherRun ? "" : ago < 120 ? `Last check ${ago} s ago` : `Last check ${Math.round(ago / 60)} min ago`;
  }
  setTimeout(awsStrip, 15000);
}
awsStrip();

const opening = location.hash.slice(1), named = opening.match(/^(\d{5})-(\d{5})-([A-Z]{1,5})$/);
if (named) {
  [$("train-a").value, $("train-b").value] = [named[1], named[2]];
  check(named[1], named[2], named[3]);
} else if (/^[\w-]{16}$/.test(opening)) {
  tripId = opening;
  $("start").hidden = true;
  refresh();
}
