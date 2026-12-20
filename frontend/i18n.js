"use strict";
// Hindi. The English text on the page is the key, so app.js and the API stay in one language.
// {1}, {2}... stand for numbers, times and station names. Text without an entry stays in English.
const HI = {
  "Will you catch your next train?": "क्या आप अपनी अगली ट्रेन पकड़ पाएँगे?",
  "For anyone changing trains in India this winter.": "इस सर्दी में ट्रेन बदलने वाले हर यात्री के लिए।",
  "Enter two trains and see how often past winter nights would have let you make the change.": "दो ट्रेनों के नंबर डालें और देखें कि पिछली सर्दियों की कितनी रातों में आप दूसरी ट्रेन पकड़ पाते।",
  "First train": "पहली ट्रेन", "Then": "फिर", "Check this connection": "यह कनेक्शन जाँचें",
  "Reading past winter nights…": "पिछली सर्दियों की रातें पढ़ी जा रही हैं…", "Try one:": "इनमें से देखें:",
  "{1}, then {2}": "{1}, फिर {2}", "Gorakhpur, New Delhi, Bhopal": "गोरखपुर, नई दिल्ली, भोपाल",
  "Lucknow, New Delhi, Indore": "लखनऊ, नई दिल्ली, इंदौर", "Change at Jhansi": "झाँसी में बदलें",
  "New connection": "नया कनेक्शन", "Share": "शेयर करें", "Link copied": "लिंक कॉपी हुआ",
  "{1} from {2} is due at {3} at {4}.": "{2} से आने वाली {1} का {3} पहुँचने का समय {4} है।",
  "{1} is due at {2} at {3}.": "{1} का {2} पहुँचने का समय {3} है।",
  "{1} to {2} leaves at {3}, {4} later.": "{2} जाने वाली {1}, {4} बाद {3} पर छूटती है।",
  "Chance you make the change on a winter night": "सर्दी की रात में दूसरी ट्रेन पकड़ पाने की संभावना",
  "From {1} past nights, December to February.": "दिसंबर से फ़रवरी की {1} पिछली रातों के आधार पर।",
  "Timetable as of {1}.": "समय-सारणी {1} की है।", "Check that both trains run on your date.": "जाँच लें कि आपकी तारीख़ को दोनों ट्रेनें चलती हैं।",
  "This is an estimate.": "यह एक अनुमान है।",
  "Arrivals of {1} at {2} are not recorded, so we carry its delay at {3} forward {4}.": "{2} पर {1} के पहुँचने का रिकॉर्ड नहीं है, इसलिए हमने {3} की देरी को {4} आगे तक वही माना है।",
  "The real spread is wider, and we cannot replay or watch this one.": "असली अंतर इससे ज़्यादा हो सकता है। इसे रीप्ले या लाइव नहीं देखा जा सकता।",
  "Safer choice": "ज़्यादा सुरक्षित विकल्प",
  "For a 90% chance, pick a train that leaves {1} at {2} or later.": "90% संभावना के लिए {1} से {2} या उसके बाद छूटने वाली ट्रेन चुनें।",
  "That is {1} after {2} is due.": "यानी {2} के तय समय से {1} बाद।",
  "This wait is long enough for a 90% chance.": "90% संभावना के लिए इतना अंतर काफ़ी है।",
  "Change at": "यहाँ बदलें", "How fast can you change trains?": "आप कितनी जल्दी ट्रेन बदल सकते हैं?",
  "My own time": "अपना समय", "Minutes you need to change trains": "ट्रेन बदलने में लगने वाले मिनट", "Quick": "जल्दी", "Luggage": "सामान के साथ", "Elders, children": "बुज़ुर्ग, बच्चे", "{1} to {2} min": "{1} से {2} मिनट",
  "Quick, {1} to {2} min": "जल्दी, {1} से {2} मिनट", "With luggage, {1} to {2} min": "सामान के साथ, {1} से {2} मिनट",
  "With elders or children, {1} to {2} min": "बुज़ुर्गों या बच्चों के साथ, {1} से {2} मिनट",
  "Watch tonight's trains live": "आज रात की ट्रेनें लाइव देखें", "Watch live, the train that left on {1}": "लाइव देखें, {1} को चली ट्रेन",
  "Or replay a real night": "या एक असली रात दोबारा देखें", "Replay a real night": "एक असली रात दोबारा देखें",
  "{1}, missed": "{1}, छूट गई", "{1}, caught": "{1}, मिल गई", "{1}, reports went silent": "{1}, रिपोर्ट बंद हो गई",
  "Get the alert by email": "ईमेल पर चेतावनी पाएँ", "Alert code": "अलर्ट कोड",
  "Without a code, alerts show on this page only.": "कोड के बिना चेतावनी सिर्फ़ इसी पेज पर दिखेगी।",
  "The fog behind this page thickens as your chance falls.": "संभावना घटने पर पीछे का कोहरा घना होता जाता है।",
  "Every window is a real night": "हर खिड़की एक असली रात है",
  "{1} of {2} winter nights were too late for {3}.": "सर्दी की {2} रातों में से {1} रातें {3} के लिए बहुत देर वाली थीं।",
  "Delays here are estimated.": "यहाँ की देरी अनुमानित है।", "Point at a window or tap it to see that night.": "किसी रात को देखने के लिए खिड़की पर टैप करें।",
  "{1}: arrived {2}.": "{1}: {2} पर पहुँची।", "Enough time.": "काफ़ी समय था।", "Too late.": "बहुत देर हो गई।", "Winter {1}": "सर्दी {1}",
  "Replay of a real night": "एक असली रात का रीप्ले", "Not a live train.": "यह लाइव ट्रेन नहीं है।", "Live reports": "लाइव रिपोर्ट",
  "From RailCore.": "RailCore से।", "Confirm with the station.": "स्टेशन से पुष्टि करें।", "One minute passes each second.": "हर सेकंड में एक मिनट बीतता है।",
  "Not checked yet.": "अभी जाँच नहीं हुई।", "Last checked {1}.": "आख़िरी जाँच {1}।", "Skip 30 min": "30 मिनट आगे", "Stop watching": "देखना बंद करें",
  "On track": "ठीक चल रहा है", "Tight": "समय कम है", "At risk": "छूटने का ख़तरा", "Disrupted": "सेवा बाधित", "Lost contact": "संपर्क टूटा", "Departed": "छूट चुकी",
  "Under {1}%": "{1}% से कम", "Over {1}%": "{1}% से ज़्यादा",
  "chance you make {1} at {2}": "संभावना कि आप {2} की {1} पकड़ लेंगे",
  "Last report": "आख़िरी रिपोर्ट", "Decide by": "कब तक तय करें", "Next train if you miss it": "छूटने पर अगली ट्रेन",
  "{1}, {2} min late, {3} min ago": "{1}, {2} मिनट लेट, {3} मिनट पहले", "{1}, on time, {2} min ago": "{1}, समय पर, {2} मिनट पहले",
  "None yet": "अभी नहीं", "Now": "अभी", "No time to give": "समय नहीं बता सकते", "{1}, {2} next day.": "{1}, अगले दिन {2}।", "{1}, {2}.": "{1}, {2}।",
  "Seats not checked.": "सीटें जाँची नहीं गईं।", "Not in our data.": "हमारे डेटा में नहीं।", "Check NTES.": "NTES पर देखें।",
  "Your change time at": "ट्रेन बदलने का समय,", "Usually platform {1} to platform {2}.": "आम तौर पर प्लेटफ़ॉर्म {1} से प्लेटफ़ॉर्म {2}।",
  "Check the station boards.": "स्टेशन के बोर्ड देखें।", "Check the station boards for platforms.": "प्लेटफ़ॉर्म के लिए स्टेशन के बोर्ड देखें।",
  "Where": "", "is": "अभी कहाँ है", "{1}, {2} min late": "{1}, {2} मिनट लेट", "{1}, on time": "{1}, समय पर", "Due {1}, no report": "समय {1}, रिपोर्ट नहीं",
  "When {1} may arrive": "{1} कब पहुँच सकती है", "Most of {1} past nights point to {2} to {3}.": "{1} पिछली रातों में से ज़्यादातर {2} से {3} के बीच बताती हैं।",
  "Arrive by {1} to have {2} minutes to change.": "ट्रेन बदलने के लिए {2} मिनट चाहिए, तो {1} तक पहुँचना होगा।",
  "Enough time to change": "बदलने का काफ़ी समय", "Too late": "बहुत देर", "Enough time": "काफ़ी समय", "{1} leaves {2}": "{1} छूटेगी {2}", "later": "बाद में",
  "Tap or point at a column for its count.": "गिनती देखने के लिए किसी स्तंभ पर टैप करें।", "{1}: {2} of {3} past nights": "{1}: {3} में से {2} रातें",
  "Show as a table": "तालिका में देखें", "Arrives": "पहुँचना", "Past nights": "पिछली रातें", "Result": "नतीजा", "{1} to {2}": "{1} से {2}", "{1} or later": "{1} या बाद में", "{1} or earlier": "{1} या पहले",
  "Alerts": "चेतावनियाँ", "None so far.": "अभी तक कोई नहीं।", "{1}: {2} at risk.": "{1}: {2} छूटने का ख़तरा।", "Email sent.": "ईमेल भेजा गया।", "Shown here only, no email.": "सिर्फ़ यहाँ दिखाया गया, ईमेल नहीं।",
  "Based on {1} past winter nights from {2}.": "{2} से आगे की {1} पिछली सर्द रातों के आधार पर।", "Based on {1} past winter nights.": "{1} पिछली सर्द रातों के आधार पर।",
  "No report yet.": "अभी कोई रिपोर्ट नहीं।", "{1} reached {2} at {3}.": "{1}, {3} पर {2} पहुँची।",
  "The next stop has not reported when expected.": "अगले स्टेशन से समय पर रिपोर्ट नहीं आई।", "Plan for a later train.": "बाद की ट्रेन की तैयारी करें।", "Keep a later train in mind.": "बाद की एक ट्रेन ध्यान में रखें।",
  "No report since {1}.": "{1} के बाद कोई रिपोर्ट नहीं।", "No report from {1} yet.": "{1} से अभी कोई रिपोर्ट नहीं।", "We cannot give a chance.": "हम संभावना नहीं बता सकते।", "Check station information.": "स्टेशन से जानकारी लें।",
  "{1} was due to leave at {2}.": "{1} के छूटने का समय {2} था।", "See the later trains.": "बाद की ट्रेनें देखें।", "{1} is cancelled.": "{1} रद्द है।", "{1} is partly cancelled.": "{1} आंशिक रूप से रद्द है।", "{1} is diverted.": "{1} का रास्ता बदला गया है।",
  "Check official updates before you travel on.": "आगे जाने से पहले आधिकारिक सूचना देखें।", "No live report yet.": "अभी कोई लाइव रिपोर्ट नहीं।", "The first check takes up to two minutes.": "पहली जाँच में दो मिनट तक लग सकते हैं।",
  "Today's free live checks are used up.": "आज की मुफ़्त लाइव जाँचें पूरी हो गईं।", "The replay and the winter odds still work.": "रीप्ले और सर्दियों के आँकड़े अब भी चलते हैं।",
  "The live feed has not answered since {1}.": "{1} के बाद लाइव फ़ीड से जवाब नहीं आया।",
  "We have no records for train {1}.": "ट्रेन {1} का रिकॉर्ड हमारे पास नहीं है।", "Check the number.": "नंबर जाँचें।", "Enter two different trains.": "दो अलग-अलग ट्रेनें डालें।",
  "{1} and {2} share no station where you can change.": "{1} और {2} का ऐसा कोई साझा स्टेशन नहीं जहाँ आप ट्रेन बदल सकें।", "Check the order of the trains.": "ट्रेनों का क्रम जाँचें।",
  "Too few winter records of {1} to give honest odds for this change.": "{1} के सर्दियों के रिकॉर्ड इतने कम हैं कि सही संभावना नहीं बता सकते।",
  "The history service did not answer.": "पुराने रिकॉर्ड वाली सेवा से जवाब नहीं आया।", "Try again in a minute.": "एक मिनट बाद फिर कोशिश करें।",
  "Cannot reach the server.": "सर्वर से संपर्क नहीं हुआ।", "Check your connection.": "अपना इंटरनेट जाँचें।", "Something went wrong.": "कुछ गड़बड़ हुई।", "Try again.": "फिर कोशिश करें।",
  "The times below may be old.": "नीचे के समय पुराने हो सकते हैं।", "This trip has ended.": "यह यात्रा समाप्त हो गई।", "Start a new one.": "नई शुरू करें।",
  "That alert code is not right.": "यह अलर्ट कोड सही नहीं है।", "Leave it empty to continue without email.": "बिना ईमेल के आगे बढ़ने के लिए इसे ख़ाली छोड़ें।",
  "Does this work?": "क्या यह सही काम करता है?", "Rule": "नियम", "Misses caught": "पकड़ी गई चूक", "False alarms": "ग़लत चेतावनी", "{1} of {2}": "{2} में से {1}",
  "Alert when under 10 min spare": "10 मिनट से कम बचने पर चेतावनी", "Same, tuned to this route": "वही नियम, इस रास्ते के लिए ठीक किया हुआ",
  "We count what happened on real past winter nights.": "हम पिछली सर्दियों की असली रातों में जो हुआ, उसे गिनते हैं।", "Nothing here is a trained model.": "यहाँ कोई प्रशिक्षित मॉडल नहीं है।",
  "We tested the alert rule on one connection, 12003 then 20156: set on winter 2023–24, then tried on winter 2024–25, 88 nights with 9 missed connections.": "चेतावनी का नियम हमने एक ही कनेक्शन पर परखा, 12003 फिर 20156: सर्दी 2023–24 पर तय किया, फिर सर्दी 2024–25 की 88 रातों पर आज़माया, जिनमें 9 बार ट्रेन छूटी।",
  "This assumes a 15 minute change and 20156 leaving on time.": "इसमें 15 मिनट में ट्रेन बदलना और 20156 का समय पर छूटना माना गया है।", "Other pairs use the same rule without their own test.": "बाक़ी जोड़ियों पर यही नियम बिना अलग जाँच के चलता है।",
  "Nine misses is a small test.": "नौ चूक की जाँच छोटी है।", "A carefully tuned simple rule does about as well at alerting.": "ध्यान से ठीक किया गया सरल नियम भी लगभग इतनी ही अच्छी चेतावनी देता है।",
  "Ours also shows the chance and how wide the arrival range is.": "हमारा तरीक़ा संभावना और पहुँचने के समय का फैलाव भी दिखाता है।",
  "Limits: third-party history, winter delays from any cause, our own estimates of change time, and the second train is assumed to leave on time.": "सीमाएँ: रिकॉर्ड किसी और स्रोत के हैं, देरी का कारण कुछ भी हो सकता है, ट्रेन बदलने का समय हमारा अनुमान है, और दूसरी ट्रेन समय पर छूटेगी ऐसा माना गया है।",
  "Runs on AWS": "AWS पर चलता है", "Checks trips every minute": "हर मिनट यात्राओं की जाँच", "Saves trips and alerts": "यात्राएँ और चेतावनियाँ सहेजता है", "Sends one email": "एक ईमेल भेजता है", "Serves this page": "यह पेज दिखाता है",
  "Last check {1} s ago": "आख़िरी जाँच {1} सेकंड पहले", "Last check {1} min ago": "आख़िरी जाँच {1} मिनट पहले", "This copy runs on a laptop, without AWS.": "यह कॉपी लैपटॉप पर चल रही है, AWS के बिना।",
};
const MONTHS = { January: "जनवरी", February: "फ़रवरी", March: "मार्च", April: "अप्रैल", May: "मई", June: "जून", July: "जुलाई",
  August: "अगस्त", September: "सितंबर", October: "अक्टूबर", November: "नवंबर", December: "दिसंबर" };
const PATTERNS = Object.entries(HI).filter(([en]) => en.includes("{1}")).map(([en, hi]) =>
  [RegExp(`^${en.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{\d\}/g, "(.+?)")}$`), hi, [...en.matchAll(/\{(\d)\}/g)].map(m => m[1])])
  .sort((a, b) => b[0].source.length - a[0].source.length); // the most specific sentence wins

const units = text => text.replace(/(\d) h\b/g, "$1 घंटे").replace(/(\d) min\b/g, "$1 मिनट").replace(/(\d) to (\d)/g, "$1 से $2").replace(/[A-Z][a-z]+/g, w => MONTHS[w] || w);
function sentence(text) {
  if (text in HI) return HI[text];
  for (const [pattern, hi, order] of PATTERNS) {
    const found = text.match(pattern);
    if (found) return hi.replace(/\{(\d)\}/g, (_, n) => units(found[order.indexOf(n) + 1]));
  }
  return units(text);
}
const hindi = text => text.replace(/\S[\s\S]*\S|\S/, all => all.split(/(?<=[.?]) (?=[A-Z0-9])/).map(sentence).join(" "));

let lang = "en";
try { lang = localStorage.getItem("lang") === "hi" ? "hi" : "en"; } catch {} // private windows can refuse storage
const english = new WeakMap(), labels = new WeakMap();

function turn(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    if (!node.data.trim() || node.parentElement?.closest("[data-fixed], script, style, noscript")) return;
    if (!english.has(node)) english.set(node, node.data);
    const text = lang === "hi" ? hindi(english.get(node)) : english.get(node);
    if (node.data !== text) node.data = text;
  } else if (node.nodeType === Node.ELEMENT_NODE) {
    if (node.hasAttribute("aria-label")) label(node);
    node.childNodes.forEach(turn);
  }
}
function label(el) {
  const shown = el.getAttribute("aria-label"), known = labels.get(el);
  if (!known || (shown !== known.en && shown !== known.hi)) labels.set(el, { en: shown, hi: hindi(shown) });
  if (shown !== labels.get(el)[lang]) el.setAttribute("aria-label", labels.get(el)[lang]);
}
const watcher = new MutationObserver(changes => {
  if (lang === "hi") for (const change of changes) change.type === "attributes" ? label(change.target) : change.addedNodes.forEach(turn);
  watcher.takeRecords(); // our own edits
});
function speak(next) {
  lang = next;
  document.documentElement.lang = lang;
  document.getElementById("lang").textContent = lang === "hi" ? "English" : "हिन्दी";
  document.getElementById("lang").lang = lang === "hi" ? "en" : "hi";
  turn(document.body);
  watcher.takeRecords();
}
document.getElementById("lang").onclick = () => {
  speak(lang === "hi" ? "en" : "hi");
  try { localStorage.setItem("lang", lang); } catch {}
};
watcher.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-label"] });
speak(lang);
