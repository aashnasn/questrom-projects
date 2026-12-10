// Chat widget. Offline mode (default): answers the FAQ below, and parametric questions ("cost for GPT-5.2 on
// tool_calling at $5") through the intent parser in assets/answer.js, computed from assets/data.json.
// For a live model: set ANTHROPIC_API_KEY in Vercel (Project Settings → Environment Variables),
// then change CHAT_ENDPOINT to "/api/chat" and push. Switch back to "" after grading.
const CHAT_ENDPOINT = "";

// Wording follows story/storyline.md (glossary). Numbers checked against assets/data.json and the notebook.
const FAQ = [
  { q: "Which setup is cheapest per ticket?", k: ["cheapest per ticket"],
    a: "At $8.01 per human ticket, the cheapest setup is DeepSeek-V3.2 on smolagents_code: $1.95 per ticket, a 75.7% saving vs all-human. Gemini 3 Pro on tool_calling ($2.13) and DeepSeek-V3.2 on tool_calling ($2.25) come next. All 18 setups cost less than an all-human team. Change the human cost per ticket in the calculator to see the ranking for your own costs." },
  { q: "Why isn't the cheapest model the cheapest per ticket?", k: ["token", "price per attempt", "cheapest model", "why kimi"],
    a: "Every failed ticket brings back the full human cost, so the resolution rate matters far more than the AI cost per attempt. Kimi-K2.5 on openai_solo has the lowest AI cost per attempt (under $0.01) but resolves under 1% of tickets, so its cost per ticket is $7.98, a saving of just 0.3%." },
  { q: "Does the framework matter?", k: ["framework matter", "harness", "does the framework"],
    a: "As much as the model. Kimi-K2.5 resolves 71% of tickets on tool_calling vs. under 1% on openai_solo. tool_calling was the most consistent framework, with every model between 62% and 76%. Choose the framework first, then the model." },
  { q: "When is a pricier model worth it?", k: ["pricier model", "worth it"],
    a: "When its gain in resolution rate is real and each extra resolution costs less than your human cost per ticket. Of 31 switches to a model that resolves more, 4 are better and cheaper, 14 are worth it at $8.01, 12 are within margin of error and 1 is not worth it. Example: on tool_calling, GPT-5.2 → Claude Opus 4.5 costs $4.03 per extra resolution, so it is worth it at $8.01. Try any pair in the upgrade check." },
  { q: "How many tickets until the platform pays for itself?", k: ["platform pay", "how many tickets"],
    a: "With a $5,000-a-month platform and the cheapest setup, the break-even volume is 825 tickets a month at $8.01 per human ticket (1,792 at $3.73, 547 at $12.05). Enter your own platform cost and volume in the calculator." },
  { q: "Where does the data come from?", k: ["data come", "source", "dataset", "where does the data", "simulated"],
    a: "4,649 recorded agent attempts from the Exgentic Agent LLM Traces v2 dataset (Hugging Face), on τ²-bench airline, retail and telecom scenarios by Sierra Research. Human cost per ticket: Gartner ($8.01 per contact, 2019) and the U.S. Bureau of Labor Statistics. Customers were simulated by an AI, so results show what agents can do, not live performance." },
];

(function () {
  const B = window.B06, V = window.B06Voice;
  const btn = document.createElement("button");
  btn.className = "chat-btn"; btn.type = "button"; btn.textContent = "Ask about the numbers";
  btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "chat-panel");
  const panel = document.createElement("div");
  panel.className = "chat-panel"; panel.id = "chat-panel"; panel.hidden = true;
  panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Ask about the numbers");
  panel.innerHTML = `
    <div class="chat-head"><span>Ask about the numbers</span><span class="chat-tools"></span><button type="button" class="chat-close" aria-label="Close">×</button></div>
    <div class="chat-log" aria-live="polite"></div>
    <p class="chat-state" role="status" hidden></p>
    <div class="chips"></div>
    <form class="chat-form"><input type="text" placeholder="e.g. cost for GPT-5.2 on tool_calling at $5" aria-label="Your question" maxlength="400"><button type="submit">Send</button></form>`;
  document.body.append(btn, panel);
  const log = panel.querySelector(".chat-log"), input = panel.querySelector("input"), chips = panel.querySelector(".chips");
  const state = panel.querySelector(".chat-state"), form = panel.querySelector("form");
  const history = [];

  // Speaker toggle in the header (shared setting with the insight card); mic where the browser supports it.
  panel.querySelector(".chat-tools").append(V.makeToggle(() => { const m = [...log.querySelectorAll(".msg.bot")].pop(); if (m) V.speak(m.dataset.say || m.textContent); }));
  const mic = V.makeMic((t) => { input.value = t; ask(t); }, (msg) => { state.textContent = msg; state.hidden = !msg; });
  if (mic) form.insertBefore(mic, form.querySelector("button[type=submit]"));

  function add(text, who) {
    const m = document.createElement("div");
    m.className = "msg " + who; m.textContent = text; log.append(m); log.scrollTop = log.scrollHeight; return m;
  }
  function botSay(text, suggest) {
    const m = add(text, "bot");
    if (suggest) {
      const box = document.createElement("div"); box.className = "msg-chips";
      suggest.forEach((q) => { const c = document.createElement("button"); c.type = "button"; c.textContent = q; c.onclick = () => ask(q); box.append(c); });
      m.append(box);
    }
    m.dataset.say = text;
    V.speak(text);
    return m;
  }
  function toggle(open) {
    panel.hidden = !open; btn.setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("chat-open", open);
    if (open) { if (!log.children.length) add("Hi. Answers come from this project's results only. Ask about any model, framework or ticket type, try a human cost (\"at $5\"), or pick a question below.", "bot"); input.focus(); }
    else V.stop();
  }
  btn.addEventListener("click", () => toggle(panel.hidden));
  const faqOpen = document.getElementById("faq-open");
  if (faqOpen) faqOpen.addEventListener("click", () => toggle(true));
  panel.querySelector(".chat-close").addEventListener("click", () => { toggle(false); btn.focus(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) { toggle(false); btn.focus(); } });
  FAQ.forEach((f) => { const c = document.createElement("button"); c.type = "button"; c.textContent = f.q; c.onclick = () => ask(f.q); chips.append(c); });

  function faqMatch(q) {
    const t = q.toLowerCase().trim().replace(/[?.!]+$/, "");
    for (const f of FAQ) if (f.q.toLowerCase().replace(/[?.!]+$/, "") === t) return f.a;
    let best = null, score = 0;
    for (const f of FAQ) { const s = f.k.filter((k) => t.includes(k)).length; if (s > score) { score = s; best = f; } }
    return best ? best.a : null;
  }
  // Offline answer: exact FAQ question, then the data parser, then FAQ keywords. null = can't answer.
  function offlineAnswer(q) {
    const exact = FAQ.find((f) => f.q.toLowerCase() === q.toLowerCase().trim());
    if (exact) return exact.a;
    let a = null;
    try { a = B.answer(q); } catch (e) { a = null; }
    return a || faqMatch(q);
  }
  const CANT = "I can't answer that from this project's results, and I won't guess. I know cost per ticket, resolution rate, upgrades, break-even, speed and LLM errors for 5 models, 4 frameworks and 3 ticket types. Try one of these:";
  function pickSuggestions() { return [...B.suggestions].sort(() => Math.random() - 0.5).slice(0, 3); }

  async function ask(q) {
    q = q.trim(); if (!q) return;
    V.stop();
    await B.ready.catch(() => null);
    add(q, "me"); input.value = "";
    history.push({ role: "user", content: q });
    if (!CHAT_ENDPOINT) {
      const a = offlineAnswer(q);
      if (a) botSay(a); else botSay(CANT, pickSuggestions());
      history.push({ role: "assistant", content: a || CANT });
      return;
    }
    const pending = add("Thinking…", "bot");
    try {
      const r = await fetch(CHAT_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: history.slice(-8) }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "request failed");
      pending.textContent = j.reply; pending.dataset.say = j.reply; V.speak(j.reply); history.push({ role: "assistant", content: j.reply });
    } catch (e) {
      const a = offlineAnswer(q) || CANT;
      pending.textContent = a + "\n\n(The live assistant is unavailable, so this answer comes from the offline mode.)"; V.speak(a);
    }
  }
  form.addEventListener("submit", (e) => { e.preventDefault(); ask(input.value); });
})();
