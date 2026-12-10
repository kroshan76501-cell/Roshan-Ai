/* Roshan AI agent – script.js
   HTML mein </body> se pehle ye line daalo:
   <script src="script.js"></script>
*/

/* ============ SETTINGS ============ */
const CONFIG = {
  name: "Roshan",
  // Asli AI ke liye apne backend ka URL yahan daalo.
  // Khaali chhodoge to Roshan apne local dimaag se jawab dega.
  API_URL: "",
  suggestions: ["Namaste", "Samay kya hua?", "Aaj ki tarikh", "12 * (8 + 5)", "Ek joke sunao", "Tum kaun ho?"]
};

/* ============ ELEMENTS ============ */
const log = document.getElementById("log");
const form = document.getElementById("form");
const input = document.getElementById("input");
const orb = document.getElementById("orb");
const chips = document.getElementById("chips");
const micBtn = document.getElementById("mic");
const voiceBtn = document.getElementById("voiceToggle");

const history = [];      // baatcheet ki yaaddasht
let speakOn = false;

/* ============ UI HELPERS ============ */
function addMsg(text, who, extraClass = "") {
  const div = document.createElement("div");
  div.className = "msg " + who + " " + extraClass;
  div.textContent = text;            // textContent => XSS safe
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
  return div;
}

function speak(text) {
  if (!speakOn || !("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "hi-IN";
  speechSynthesis.speak(u);
}

/* ============ LOCAL BRAIN (bina internet/API ke) ============ */
const jokes = [
  "Teacher: Tum late kyun aaye? Student: Sir, board pe likha tha 'School ahead, go slow'!",
  "Pappu ne computer se kaha: tum bahut smart ho. Computer: Bas, tumhare jaisa 'user' mil jaye.",
  "Doctor: Aapko aaram ki zaroorat hai. Mareez: Wahi to chahiye, bas boss ko bata do!"
];

function calc(expr) {
  // sirf number aur + - * / ( ) . % ki ijazat
  if (!/^[\d\s+\-*/().%]+$/.test(expr)) return null;
  try {
    const v = Function('"use strict";return (' + expr + ")")();
    return Number.isFinite(v) ? v : null;
  } catch { return null; }
}

function localBrain(raw) {
  const t = raw.toLowerCase().trim();
  const has = (...w) => w.some(x => t.includes(x));

  const math = calc(t.replace(/x/g, "*").replace(/,/g, ""));
  if (math !== null && /\d/.test(t) && /[+\-*/%]/.test(t)) return "Jawab hai: " + math;

  if (has("namaste", "hello", "hi", "hey", "salaam", "pranam"))
    return "Namaste! Main Roshan hoon. Aaj main aapki kya madad kar sakta hoon?";
  if (has("kaun ho", "tum kaun", "aap kaun", "who are you", "apna naam", "tumhara naam"))
    return "Main Roshan hoon, ek AI agent. Main sawaalon ke jawab, calculation, samay aur tarikh bata sakta hoon, aur chat bhi kar sakta hoon.";
  if (has("samay", "time", "kitne baje", "baje"))
    return "Abhi samay hai " + new Date().toLocaleTimeString("hi-IN", {hour: "2-digit", minute: "2-digit"});
  if (has("tarikh", "date", "aaj kya din", "din kaun"))
    return "Aaj ki tarikh: " + new Date().toLocaleDateString("hi-IN", {weekday: "long", day: "numeric", month: "long", year: "numeric"});
  if (has("joke", "chutkula", "hansao"))
    return jokes[Math.floor(Math.random() * jokes.length)];
  if (has("madad", "help", "kya kar sakte"))
    return "Main ye kar sakta hoon:\n• Calculation (jaise 25 * 4)\n• Samay aur tarikh batana\n• Joke sunana\n• Aapse baat karna\nAsli AI jawab ke liye API_URL set karo.";
  if (has("shukriya", "thanks", "dhanyavaad", "thank you"))
    return "Koi baat nahi! Aur kuch poochna ho to bataiye.";
  if (has("bye", "alvida", "phir milte"))
    return "Alvida! Phir milte hain.";

  return "Ye mujhe abhi samajh nahi aaya. 'madad' likhkar dekho main kya kar sakta hoon, ya API_URL jodkar mujhe asli AI se connect karo.";
}

/* ============ AI BRAIN (apne backend se) ============ */
async function remoteBrain(message) {
  const res = await fetch(CONFIG.API_URL, {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify({message, history})
  });
  if (!res.ok) throw new Error("Server error " + res.status);
  const data = await res.json();
  return data.reply;                 // backend ko {"reply": "..."} bhejna hoga
}

async function think(message) {
  if (CONFIG.API_URL) {
    try { return await remoteBrain(message); }
    catch (e) { return "Server se connect nahi ho paaya (" + e.message + "). API_URL check karo."; }
  }
  await new Promise(r => setTimeout(r, 400));   // thoda "soch raha hoon" effect
  return localBrain(message);
}

/* ============ SEND FLOW ============ */
async function send(text) {
  text = text.trim();
  if (!text) return;
  addMsg(text, "me");
  history.push({role: "user", content: text});
  input.value = "";

  orb.classList.add("busy");
  const typing = addMsg("Roshan soch raha hai…", "bot", "typing");
  const reply = await think(text);
  typing.remove();
  orb.classList.remove("busy");

  addMsg(reply, "bot");
  history.push({role: "assistant", content: reply});
  speak(reply);
}

form.addEventListener("submit", e => { e.preventDefault(); send(input.value); });

/* ============ SUGGESTION CHIPS ============ */
CONFIG.suggestions.forEach(s => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = s;
  b.addEventListener("click", () => send(s));
  chips.appendChild(b);
});

/* ============ VOICE ============ */
voiceBtn.addEventListener("click", () => {
  speakOn = !speakOn;
  voiceBtn.setAttribute("aria-pressed", speakOn);
  if (!speakOn && "speechSynthesis" in window) speechSynthesis.cancel();
});

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SR) {
  const rec = new SR();
  rec.lang = "hi-IN";
  rec.onresult = e => { send(e.results[0][0].transcript); };
  rec.onend = () => micBtn.classList.remove("on");
  rec.onerror = () => micBtn.classList.remove("on");
  micBtn.addEventListener("click", () => { micBtn.classList.add("on"); rec.start(); });
} else {
  micBtn.style.display = "none";    // browser mic support nahi deta
}

/* ============ START ============ */
addMsg("Namaste! Main Roshan hoon, aapka AI agent. Kuch bhi poochho ya neeche se koi option chuno.", "bot");
input.focus();
