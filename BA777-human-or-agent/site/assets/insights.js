// Insight card, "Show me another insight" and the guided tour (BA777 Team B06).
// Every sentence is computed live from assets/data.json through B06 (assets/core.js) at the calculator's
// current human cost per ticket. Updates when the viewer clicks a chart bar, a table row, a framework or
// ticket-type choice, an upgrade pair, a dashboard tab, or (signed-in viewers) a mark in the live Tableau viz.
(function () {
  const B = window.B06, V = window.B06Voice;
  const fmt$ = B.fmt$, pct = B.pct;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- card
  const card = document.createElement("aside");
  card.className = "insight"; card.id = "insight"; card.setAttribute("aria-label", "Insight");
  card.innerHTML = `
    <div class="ins-head">
      <span class="ins-title">Insight</span>
      <span class="ins-tools"></span>
      <button type="button" class="ins-min" aria-expanded="true" aria-controls="ins-body" title="Hide the insight card">–</button>
    </div>
    <div class="ins-body" id="ins-body">
      <p class="ins-step" hidden></p>
      <p class="ins-text" aria-live="polite"></p>
      <div class="ins-actions">
        <button type="button" class="ins-back btn ghost sm" hidden>Back</button>
        <button type="button" class="ins-next btn sm" hidden>Next</button>
        <button type="button" class="ins-end btn ghost sm" hidden>End tour</button>
        <button type="button" class="ins-another btn sm">Show me another insight</button>
        <button type="button" class="ins-tour btn ghost sm">Take the tour</button>
      </div>
    </div>`;
  document.body.append(card);
  const $ = (s) => card.querySelector(s);
  const text = $(".ins-text"), stepEl = $(".ins-step"), minBtn = $(".ins-min"), body = $(".ins-body");
  $(".ins-tools").append(V.makeToggle(() => V.speak(text.textContent)));

  let last = null;          // function that rebuilds the current insight (so it follows H)
  let collapsed = true;
  setCollapsed(true);

  function setCollapsed(v) {
    collapsed = v; card.classList.toggle("collapsed", v); body.hidden = v;
    minBtn.setAttribute("aria-expanded", String(!v));
    minBtn.textContent = v ? "Show" : "–";
    minBtn.title = v ? "Show the insight card" : "Hide the insight card";
    minBtn.setAttribute("aria-label", v ? "Show the insight card" : "Hide the insight card");
  }
  minBtn.addEventListener("click", () => { setCollapsed(!collapsed); if (collapsed) V.stop(); });

  // Show an insight. build() returns the sentence; speak only for viewer actions.
  function show(build, { speak = true } = {}) {
    let t = "";
    try { t = build(); } catch (e) { t = ""; }
    if (!t) return;
    last = build;
    text.textContent = t;
    if (collapsed) setCollapsed(false);
    if (speak) V.speak(t); else V.stop();
  }

  // ---------- insight builders (all numbers from B06 at the current H)
  const H = () => B.H();
  function setupInsight(m, f) {
    return () => {
      const s = B.stats({ m, f }, H());
      if (!s) return "";
      const hard = B.byDomain({ m, f })[0];
      let t = `${B.setupName(m, f)}: ${fmt$(s.cpt)} per ticket at ${fmt$(H())} per human ticket, a ${pct(s.save)} saving vs all-human. It costs less than an all-human team once a human ticket costs more than ${fmt$(s.beH)}.`;
      if (hard) t += ` Its hardest ticket type is ${hard.d}, with a ${pct(hard.s.R)} resolution rate.`;
      if (s.errRate >= 0.05) t += ` ${pct(s.errRate)} of its LLM calls returned an error.`;
      if (s.minsPerRes != null && s.minsPerRes >= 3) t += ` It takes ${s.minsPerRes.toFixed(1)} minutes per resolved ticket.`;
      return t;
    };
  }
  function modelInsight(m) {
    return () => {
      const list = B.setups({ m }, H()).sort((a, b) => a.R - b.R);
      if (!list.length) return "";
      const cheap = [...list].sort((a, b) => a.cpt - b.cpt)[0];
      return `${m} resolves ${pct(list[0].R)} of tickets on ${list[0].f} and ${pct(list[list.length - 1].R)} on ${list[list.length - 1].f}. Its cheapest setup is ${cheap.label} at ${fmt$(cheap.cpt)} per ticket at ${fmt$(H())} per human ticket.`;
    };
  }
  function frameworkInsight(f) {
    return () => {
      const list = B.setups({ f }, H());
      if (!list.length) return "";
      const byR = [...list].sort((a, b) => a.R - b.R), byC = [...list].sort((a, b) => a.cpt - b.cpt), s = B.stats({ f }, H());
      let t = `On ${f}, resolution rates run from ${pct(byR[0].R)} (${byR[0].m}) to ${pct(byR[byR.length - 1].R)} (${byR[byR.length - 1].m}). The cheapest setup is ${byC[0].label} at ${fmt$(byC[0].cpt)} per ticket.`;
      t += s.minsPerRes != null ? ` ${s.minsPerRes.toFixed(1)} minutes per resolved ticket; ${pct(s.errRate)} of LLM calls returned an error.` : ` ${pct(s.errRate)} of LLM calls returned an error (its timer is unreliable, so no minutes).`;
      return t;
    };
  }
  function domainInsight(d) {
    return () => {
      if (d === "all") return allInsight()();
      const s = B.stats({ d }, H()), list = B.setups({ d }, H()).sort((a, b) => a.cpt - b.cpt);
      const lowest = B.MODELS.filter((m) => { const x = B.byDomain({ m })[0]; return x && x.d === d; }).length;
      let t = `On ${d} tickets the AI resolves ${pct(s.R)}. The cheapest setup is ${list[0].label} at ${fmt$(list[0].cpt)} per ticket, a ${pct(list[0].save)} saving vs all-human at ${fmt$(H())} per human ticket.`;
      t += lowest ? ` ${d[0].toUpperCase() + d.slice(1)} is the hardest ticket type for ${lowest} of ${B.MODELS.length} models.` : ` No model finds ${d} its hardest ticket type.`;
      return t;
    };
  }
  function allInsight() {
    return () => {
      const list = B.setups({}, H()).sort((a, b) => a.cpt - b.cpt), n = list.filter((s) => s.cpt < H()).length;
      return `At ${fmt$(H())} per human ticket, ${n} of ${list.length} setups cost less than an all-human team. The cheapest is ${list[0].label} at ${fmt$(list[0].cpt)} per ticket (${pct(list[0].save)} saving vs all-human); the most expensive is ${list[list.length - 1].label} at ${fmt$(list[list.length - 1].cpt)}.`;
    };
  }
  function upgradeInsight(f, from, to) {
    return () => {
      const u = B.upgrade(f, from, to, H());
      if (!u) return from === to ? "" : `${from} and ${to} were not both tested on ${f}.`;
      return u.text + (u.cpe != null ? ` Break-even human cost for this upgrade: ${fmt$(u.cpe)}.` : "");
    };
  }
  function p1Insight() {
    return () => {
      const list = B.setups({}, H()).sort((a, b) => a.cpt - b.cpt), n = list.filter((s) => s.cpt < H()).length;
      const vol = B.breakEvenVolume(list[0].cpt, H());
      const be = [...list].sort((a, b) => a.beH - b.beH), under1 = be.filter((s) => s.beH < 1).length;
      return `P1 | The decision: at ${fmt$(H())} per human ticket, ${n} of ${list.length} setups cost less than an all-human team. The cheapest, ${list[0].label}, costs ${fmt$(list[0].cpt)} per ticket and, with a ${fmt$(B.fee(), 0)}-a-month platform, pays for itself at ${isFinite(vol) ? B.int(vol) + " tickets a month" : "no volume"}. Every setup pays off once a human ticket costs more than ${fmt$(be[be.length - 1].beH)}; ${under1} of ${be.length} pay off below $1.`;
    };
  }
  function p2Insight() {
    return () => {
      const all = B.allSwitches(H()), costlier = all.filter((u) => u.dC > 0);
      const real = costlier.filter((u) => u.sig), worth = real.filter((u) => u.cpe < H());
      return `P2 | Is a pricier model worth it?: at ${fmt$(H())} per human ticket, ${worth.length} of ${real.length} costlier upgrades with a real gain are Worth it, and ${costlier.length - real.length} more gain less than the margin of error. An upgrade pays off when each extra resolution costs less than a human ticket.`;
    };
  }
  function speedInsight() {
    return () => {
      const cc = B.stats({ f: "claude_code" }), others = ["tool_calling", "smolagents_code"].map((f) => B.stats({ f }));
      const opus = B.stats({ m: "Claude Opus 4.5", f: "claude_code" }), all = B.stats({});
      return `Speed and errors are a caveat, not a cost: claude_code takes ${cc.minsPerRes.toFixed(1)} minutes per resolved ticket vs. ${others.map((s) => s.minsPerRes.toFixed(1)).join(" and ")} on tool_calling and smolagents_code. Claude Opus 4.5 on claude_code sees ${pct(opus.errRate)} of its LLM calls return an error (${pct(all.errRate)} across all runs), yet still resolves ${pct(opus.R, 0)} of tickets, because errors are retried inside the run.`;
    };
  }
  function frameworkMattersInsight() {
    return () => {
      const a = B.stats({ m: "Kimi-K2.5", f: "tool_calling" }), b = B.stats({ m: "Kimi-K2.5", f: "openai_solo" });
      return `The framework matters as much as the model: Kimi-K2.5 resolves ${pct(a.R, 0)} of tickets on tool_calling vs. under 1% (${pct(b.R)}) on openai_solo. That gap moves its cost per ticket from ${fmt$(a.cpt)} to ${fmt$(b.cpt)} at ${fmt$(H())} per human ticket. Choose the framework first, then the model.`;
    };
  }
  function airlineInsight() {
    return () => {
      const by = B.byDomain({}), n = B.MODELS.filter((m) => B.byDomain({ m })[0].d === "airline").length;
      return `Airline is the hardest ticket type for ${n} of ${B.MODELS.length} models. Across all runs the resolution rate is ${by.map((x) => `${pct(x.s.R)} on ${x.d}`).join(", ")}. Pick "Airline" under Ticket type in the calculator to see how the ranking changes.`;
    };
  }
  function upgradeOverviewInsight() {
    return () => {
      const all = B.allSwitches(H()), c = (v) => all.filter((u) => u.verdict === v).length;
      return `Is a pricier model worth it? Only when the gain is real and each extra resolution costs less than a human ticket. At ${fmt$(H())}, of ${all.length} switches to a model that resolves more: ${c("Better and cheaper")} better and cheaper, ${c("Worth it")} Worth it, ${c("Within margin of error")} Within margin of error, ${c("Not worth it")} Not worth it.`;
    };
  }

  // ---------- "Show me another insight": a shuffled deck of every kind
  let deck = [];
  function refill() {
    const items = [allInsight(), frameworkMattersInsight(), airlineInsight(), upgradeOverviewInsight(), speedInsight(), p1Insight()];
    B.setups({}, H()).forEach((s) => items.push(setupInsight(s.m, s.f)));
    B.FRAMEWORKS.forEach((f) => items.push(frameworkInsight(f)));
    B.DOMAINS.forEach((d) => items.push(domainInsight(d)));
    B.allSwitches(H()).filter((u) => u.verdict !== "Not an upgrade").forEach((u) => items.push(upgradeInsight(u.f, u.from, u.to)));
    for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
    deck = items;
  }
  $(".ins-another").addEventListener("click", () => { endTour(); if (!deck.length) refill(); show(deck.pop()); });

  // ---------- guided tour
  const TOUR = [
    { sel: "#calculator", build: () => { const s = B.setups({}, H()).sort((a, b) => a.cpt - b.cpt)[0]; return `Cheapest setup. ${setupInsight(s.m, s.f)()}`; } },
    { sel: "#explore", build: frameworkMattersInsight() },
    { sel: "#explore", build: airlineInsight() },
    { sel: "#upgrade", build: upgradeOverviewInsight() },
    { sel: "#dashboard", build: speedInsight() },
  ];
  let step = -1;
  function goStep(i) {
    step = i;
    const s = TOUR[i];
    const target = document.querySelector(s.sel);
    if (target) target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    stepEl.hidden = false; stepEl.textContent = `Tour · step ${i + 1} of ${TOUR.length}`;
    $(".ins-back").hidden = i === 0; $(".ins-next").hidden = false; $(".ins-end").hidden = false;
    $(".ins-next").textContent = i === TOUR.length - 1 ? "Finish" : "Next";
    $(".ins-another").hidden = true; $(".ins-tour").hidden = true;
    show(s.build);
    $(".ins-next").focus({ preventScroll: true });
  }
  function endTour() {
    if (step < 0) return;
    step = -1; stepEl.hidden = true;
    $(".ins-back").hidden = $(".ins-next").hidden = $(".ins-end").hidden = true;
    $(".ins-another").hidden = $(".ins-tour").hidden = false;
  }
  $(".ins-tour").addEventListener("click", () => goStep(0));
  $(".ins-next").addEventListener("click", () => { if (step < TOUR.length - 1) goStep(step + 1); else { endTour(); show(() => "Tour finished. Click any bar, table row or choice on the page for a new insight, or ask the chatbot a question."); } });
  $(".ins-back").addEventListener("click", () => { if (step > 0) goStep(step - 1); });
  $(".ins-end").addEventListener("click", () => { endTour(); V.stop(); });
  // Hero buttons
  document.querySelectorAll("[data-insight-action]").forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.insightAction === "tour") goStep(0); else $(".ins-another").click();
  }));

  // ---------- page interactions → insights
  function setupFrom(el) { return el && el.dataset.m && el.dataset.f ? setupInsight(el.dataset.m, el.dataset.f) : null; }
  document.addEventListener("click", (e) => {
    const row = e.target.closest("#chart .row, #setup-table tbody tr");
    if (row) { const b = setupFrom(row); if (b) { endTour(); show(b); } return; }
    const tab = e.target.closest('#tableau [role="tab"]');
    if (tab) { endTour(); show(tab.dataset.key === "dash2" ? p2Insight() : p1Insight()); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const row = e.target.closest && e.target.closest("#chart .row, #setup-table tbody tr");
    if (row) { e.preventDefault(); const b = setupFrom(row); if (b) { endTour(); show(b); } }
  });
  document.addEventListener("change", (e) => {
    const id = e.target.id;
    if (id === "domain") { endTour(); show(domainInsight(e.target.value)); }
    else if (id === "fw-filter") { endTour(); show(e.target.value === "all" ? allInsight() : frameworkInsight(e.target.value)); }
    else if (id === "up-fw" || id === "up-from" || id === "up-to") {
      const f = document.getElementById("up-fw").value, a = document.getElementById("up-from").value, b = document.getElementById("up-to").value;
      endTour(); show(upgradeInsight(f, a, b));
    }
  });
  // H or platform changed: refresh the current insight quietly so its numbers follow the calculator.
  const inputs = document.getElementById("inputs");
  if (inputs) inputs.addEventListener("input", (e) => { if (e.target.id !== "domain" && last && !collapsed) setTimeout(() => show(last, { speak: false }), 0); });

  // ---------- live Tableau viz: feed selected marks into the card (signed-in viewers only; silent otherwise)
  document.addEventListener("b06:vizready", (e) => {
    const el = e.detail && e.detail.el;
    if (!el || el.dataset.b06Marks) return;
    el.dataset.b06Marks = "1";
    el.addEventListener("markselectionchanged", async (ev) => {
      try {
        const marks = await ev.detail.getMarksAsync();
        const table = marks && marks.data && marks.data[0];
        if (!table || !table.data || !table.data.length) return;
        const cols = table.columns.map((c, i) => ({ i, name: (c.fieldName || "").toLowerCase() }));
        const pick = cols.filter((c) => /setup|model|framework|upgrade|domain/.test(c.name));
        const row = table.data[0];
        const txt = (pick.length ? pick : cols).map((c) => { const v = row[c.i]; return v && (v.formattedValue || v.value); }).filter(Boolean).join(" ");
        const p = B.parse(txt);
        let build = null;
        if (p.models.length >= 2 && p.frameworks[0]) build = upgradeInsight(p.frameworks[0], p.models[0], p.models[1]);
        else if (p.models[0] && p.frameworks[0]) build = setupInsight(p.models[0], p.frameworks[0]);
        else if (p.models[0]) build = modelInsight(p.models[0]);
        else if (p.frameworks[0]) build = frameworkInsight(p.frameworks[0]);
        else if (p.domains[0]) build = domainInsight(p.domains[0]);
        if (build) { endTour(); show(build); }
      } catch (err) { /* viz not available or no usable fields: stay quiet */ }
    });
  });

  B.ready.then(() => { refill(); text.textContent = "Click a bar, a table row or any choice on the page and an insight appears here. Or take the 1-minute tour."; });
})();
