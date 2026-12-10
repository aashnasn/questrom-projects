// Human or Agent? interactive cost calculator (BA777 Team B06)
// Data: assets/data.json, exported from BigQuery table ba-777-team06.dashboard.setup_domain
(function () {
  const $ = (id) => document.getElementById(id);
  const fmt$ = (v, d = 2) => "$" + v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const fmtK = (v) => "$" + Math.round(v).toLocaleString("en-US");
  const pct = (v, d = 0) => (100 * v).toFixed(d) + "%";
  const GARTNER = 8.01, MIN_RUNS = 30;
  let ROWS = [];
  const state = { sortKey: "hyb", asc: true };

  // ---------- inputs
  function humanCost() {
    const own = document.querySelector('input[name="hmode"]:checked').value === "own";
    if (!own) return { H: GARTNER, own };
    const salary = +$("salary").value || 0, over = (+$("overhead").value || 0) / 100;
    const aht = Math.max(+$("aht").value || 1, 0.5), occ = Math.min(Math.max((+$("occ").value || 75) / 100, 0.05), 1);
    const hourly = (salary * (1 + over)) / 2080;
    const perHour = (60 / aht) * occ;
    return { H: hourly / perHour, own, hourly, perHour };
  }

  // ---------- aggregation
  function setups(domain, framework) {
    const map = new Map();
    for (const r of ROWS) {
      if (domain !== "all" && r.d !== domain) continue;
      if (framework && framework !== "all" && r.f !== framework) continue;
      const k = r.m + "|" + r.f;
      const s = map.get(k) || { m: r.m, f: r.f, label: r.m + " on " + r.f, n: 0, r: 0, c: 0, mins: 0, tr: 0, timed: r.f !== "openai_solo" };
      s.n += r.n; s.r += r.r; s.c += r.c; s.mins += r.mins; s.tr += r.tr;
      map.set(k, s);
    }
    return [...map.values()].map((s) => {
      s.R = s.r / s.n; s.C = s.c / s.n;
      s.moe = 1.96 * Math.sqrt((s.R * (1 - s.R)) / s.n);
      s.avgMin = s.timed && s.tr ? s.mins / s.tr : null;
      return s;
    });
  }
  function withCost(list, H) {
    for (const s of list) {
      s.fallback = (1 - s.R) * H;
      s.hyb = s.C + s.fallback;
      s.save = 1 - s.hyb / H;
    }
    return list;
  }

  // ---------- hero: best setup + chart
  function renderHero() {
    const hc = humanCost();
    const H = hc.H;
    const vol = Math.max(+$("volume").value || 0, 0), fee = Math.max(+$("fee").value || 0, 0);
    const dom = $("domain").value;
    $("bench-box").hidden = hc.own; $("own-box").hidden = !hc.own;
    $("h-out").innerHTML = hc.own
      ? `Human cost per ticket: <strong>${fmt$(H)}</strong><br><span class="hint">${fmt$(hc.hourly)} per hour fully loaded, ${hc.perHour.toFixed(1)} tickets per hour</span>`
      : `Human cost per ticket: <strong>${fmt$(H)}</strong>`;

    const list = withCost(setups(dom).filter((s) => s.n >= MIN_RUNS), H).sort((a, b) => a.hyb - b.hyb);
    const best = list[0], worst = list[list.length - 1];
    const human = vol * H, hybrid = vol * best.hyb + fee, monthly = human - hybrid;
    const gap = H - best.hyb;
    const breakEven = gap > 0 ? Math.ceil(fee / gap) : Infinity;
    // Wording follows the storyline's calculator microcopy (story/storyline.md, section 4).
    $("best").innerHTML = gap > 0 ? `
      <p class="big">At ${fmt$(H)} per human ticket, ${best.label} costs ${fmt$(best.hyb)} per ticket, a ${pct(best.save, 1)} saving vs all-human.</p>
      <p>${fee > 0 ? `With a ${fmtK(fee)}-a-month platform, it pays for itself at <strong>${breakEven.toLocaleString("en-US")} tickets a month</strong>.` : "With no platform cost, it saves money from the first ticket."}</p>
      <p>That is <span class="num-ai">${fmt$(best.C)}</span> AI cost per attempt plus <span class="num-hu">${fmt$(best.fallback)}</span> human fallback per ticket for the ${pct(1 - best.R)} of tickets a person still handles.
      At ${vol.toLocaleString("en-US")} tickets a month, you pay <strong>${fmtK(hybrid)}</strong> including the platform, against <strong>${fmtK(human)}</strong> for an all-human team:
      ${monthly >= 0 ? `<strong>${fmtK(monthly)}</strong> a month less.` : `<strong>${fmtK(-monthly)}</strong> a month more (below the break-even volume).`}</p>
      <p>The most expensive setup, ${worst.label}, costs ${fmt$(worst.hyb)} per ticket.</p>`
      : `<p class="big">At ${fmt$(H)} per human ticket, no setup is cheaper than an all-human team.</p>
      <p>The cheapest setup, ${best.label}, costs ${fmt$(best.hyb)} per ticket.</p>`;
    drawChart(list, H);
    renderTable();
  }

  function drawChart(list, H) {
    const el = $("chart"); const W = Math.max(el.clientWidth || 760, 320), narrow = W < 560;
    const rowH = 26, top = 8, labelW = narrow ? 172 : 230, right = 54, axisH = 26;
    const max = Math.max(H, ...list.map((s) => s.hyb)) * 1.02;
    const x = (v) => labelW + (v / max) * (W - labelW - right);
    const h = top + list.length * rowH + axisH;
    const ticks = niceTicks(max);
    let svg = `<svg viewBox="0 0 ${W} ${h}" xmlns="http://www.w3.org/2000/svg">`;
    for (const t of ticks) svg += `<line class="grid" x1="${x(t)}" x2="${x(t)}" y1="${top}" y2="${h - axisH + 4}"/><text class="axis" x="${x(t)}" y="${h - 6}" text-anchor="middle">$${t}</text>`;
    list.forEach((s, i) => {
      const y = top + i * rowH, bh = 16;
      svg += `<g class="row" tabindex="0" data-i="${i}" data-m="${s.m}" data-f="${s.f}" aria-label="${s.label}: ${fmt$(s.hyb)} per ticket. Press Enter for an insight.">
        <text class="lbl" x="${labelW - 10}" y="${y + 13}" text-anchor="end">${narrow ? s.m.replace("Claude Opus 4.5","Claude Opus").replace("Gemini 3 Pro","Gemini") + " / " + s.f.replace("_code","").replace("tool_calling","tool_call").replace("openai_solo","oa_solo") : s.label}</text>
        <rect x="${x(0)}" y="${y + 1}" width="${Math.max(x(s.C) - x(0), 1)}" height="${bh}" fill="var(--ai)"/>
        <rect x="${x(s.C)}" y="${y + 1}" width="${Math.max(x(s.hyb) - x(s.C), 0)}" height="${bh}" fill="var(--human)"/>
        <text class="val" x="${x(s.hyb) + 6}" y="${y + 13}">${fmt$(s.hyb)}</text></g>`;
    });
    svg += `<line x1="${x(H)}" x2="${x(H)}" y1="${top - 4}" y2="${h - axisH + 4}" stroke="var(--bad)" stroke-width="2"/>`;
    svg += `</svg>`;
    el.innerHTML = svg;
    el.querySelectorAll(".row").forEach((g) => {
      const s = list[+g.dataset.i];
      const html = `<b>${s.label}</b><br>Resolution rate ${pct(s.R, 1)} (±${(100 * s.moe).toFixed(1)} points), ${s.n} runs<br>AI cost per attempt ${fmt$(s.C, 3)} · human fallback per ticket ${fmt$(s.fallback)}<br>Cost per ticket ${fmt$(s.hyb)}, a ${pct(s.save, 1)} saving vs all-human`;
      g.addEventListener("mousemove", (e) => tip(html, e.clientX, e.clientY));
      g.addEventListener("mouseleave", hideTip);
      g.addEventListener("focus", () => { const r = g.getBoundingClientRect(); tip(html, r.left + r.width / 2, r.top); });
      g.addEventListener("blur", hideTip);
    });
  }
  function niceTicks(max) {
    const step = max > 12 ? 4 : max > 6 ? 2 : 1;
    const out = [];
    for (let t = 0; t <= max; t += step) out.push(t);
    return out;
  }
  function tip(html, cx, cy) {
    const t = $("tip"); t.innerHTML = html; t.hidden = false;
    const w = t.offsetWidth, hgt = t.offsetHeight;
    t.style.left = Math.min(Math.max(cx - w / 2, 8), innerWidth - w - 8) + "px";
    t.style.top = Math.max(cy - hgt - 12, 8) + "px";
  }
  function hideTip() { $("tip").hidden = true; }

  // ---------- comparison table
  function renderTable() {
    const H = humanCost().H, dom = $("domain").value, fw = $("fw-filter").value;
    const list = withCost(setups(dom, fw), H);
    const k = state.sortKey, dir = state.asc ? 1 : -1;
    list.sort((a, b) => {
      const va = a[k] ?? Infinity, vb = b[k] ?? Infinity;
      return typeof va === "string" ? dir * va.localeCompare(vb) : dir * (va - vb);
    });
    const domName = dom === "all" ? "all ticket types" : dom + " tickets";
    $("explore-h").textContent = `Showing ${domName} at ${fmt$(H)} human cost per ticket (set in the calculator above).`;
    $("setup-table").querySelector("tbody").innerHTML = list.map((s) => `
      <tr class="${s.n < MIN_RUNS ? "small" : ""}" data-m="${s.m}" data-f="${s.f}" tabindex="0" title="Click for an insight about this setup">
        <td>${s.label}${s.n < MIN_RUNS ? " <span class='pm'>(few runs)</span>" : ""}</td>
        <td class="num">${s.n}</td>
        <td class="num"><span class="barcell" style="width:${Math.round(60 * s.R)}px"></span>${pct(s.R, 1)} <span class="pm">±${(100 * s.moe).toFixed(1)}</span></td>
        <td class="num">${fmt$(s.C, 3)}</td>
        <td class="num"><strong>${fmt$(s.hyb)}</strong></td>
        <td class="num">${pct(s.save, 1)}</td>
        <td class="num">${s.avgMin == null ? "" : s.avgMin.toFixed(1)}</td>
      </tr>`).join("");
    document.querySelectorAll("#setup-table th button").forEach((b) => {
      if (b.dataset.k === k) b.setAttribute("aria-sort", state.asc ? "ascending" : "descending");
      else b.removeAttribute("aria-sort");
    });
  }

  // ---------- upgrade check
  function fillUpgradeSelects() {
    const fws = [...new Set(ROWS.map((r) => r.f))].sort();
    $("up-fw").innerHTML = fws.map((f) => `<option${f === "tool_calling" ? " selected" : ""}>${f}</option>`).join("");
    $("fw-filter").innerHTML = `<option value="all">All frameworks</option>` + fws.map((f) => `<option>${f}</option>`).join("");
    fillModels();
  }
  function fillModels() {
    const fw = $("up-fw").value;
    const list = setups("all", fw).filter((s) => s.n >= MIN_RUNS).sort((a, b) => a.C - b.C);
    const opts = list.map((s) => `<option value="${s.m}">${s.m}</option>`).join("");
    const prevFrom = $("up-from").value, prevTo = $("up-to").value;
    $("up-from").innerHTML = opts; $("up-to").innerHTML = opts;
    $("up-from").value = list.some((s) => s.m === prevFrom) ? prevFrom : list[0].m;
    $("up-to").value = list.some((s) => s.m === prevTo) ? prevTo : list[list.length - 1].m;
    renderUpgrade();
  }
  function renderUpgrade() {
    const H = humanCost().H, fw = $("up-fw").value;
    const list = setups("all", fw).filter((s) => s.n >= MIN_RUNS);
    const a = list.find((s) => s.m === $("up-from").value), b = list.find((s) => s.m === $("up-to").value);
    const box = $("verdict");
    if (!a || !b) { box.innerHTML = ""; return; }
    if (a.m === b.m) { box.innerHTML = `<p class="head">Pick two different models to compare.</p>`; return; }
    const dR = b.R - a.R, dC = b.C - a.C;
    const margin = 1.96 * Math.sqrt((a.R * (1 - a.R)) / a.n + (b.R * (1 - b.R)) / b.n);
    const sig = Math.abs(dR) > margin;
    const hybA = a.C + (1 - a.R) * H, hybB = b.C + (1 - b.R) * H;
    // Verdict wording follows the storyline glossary: Worth it / Not worth it / Within margin of error,
    // plus "Better and cheaper" and "Not an upgrade" in text. Classification logic unchanged.
    const ext = (100 * Math.abs(dR)).toFixed(1), mg = (100 * margin).toFixed(1);
    let head, cls, cpe = null;
    if (dR <= 0 && dC >= 0) { head = dR === 0 ? `Not an upgrade. ${b.m} resolves the same share of tickets on this framework and costs more per attempt.` : `Not an upgrade. ${b.m} resolves fewer tickets on this framework.`; cls = "no"; }
    else if (dR >= 0 && dC <= 0) { head = `Better and cheaper. ${b.m} resolves more and costs less per attempt. Switch.`; cls = "yes"; }
    else if (dR > 0) {
      cpe = dC / dR;
      if (cpe < H) { head = `Worth it. ${b.m} resolves ${ext} more tickets in 100 for ${fmt$(cpe)} per extra resolution, below your ${fmt$(H)} human cost per ticket.`; cls = "yes"; }
      else { head = `Not worth it. Each extra resolution costs ${fmt$(cpe)}, above your ${fmt$(H)} human cost per ticket. It pays off once H is above ${fmt$(cpe)}.`; cls = "no"; }
    } else { head = `Not an upgrade. ${b.m} resolves fewer tickets on this framework, though it costs ${fmt$(-dC, 3)} less per attempt.`; cls = "no"; }
    if (!sig && dR > 0) { head = `Within margin of error. The gain of ${ext} points is smaller than ±${mg} points, so it is not proven.`; cls = "maybe"; }
    else if (!sig && dR < 0) head += ` The drop of ${ext} points is within the ±${mg}-point margin of error.`;
    box.innerHTML = `<p class="head ${cls}">${head}</p>
      <dl>
        <dt>Resolution rate</dt><dd>${pct(a.R, 1)} → ${pct(b.R, 1)} (${dR >= 0 ? "+" : ""}${(100 * dR).toFixed(1)} points, margin ±${mg})</dd>
        <dt>AI cost per attempt</dt><dd>${fmt$(a.C, 3)} → ${fmt$(b.C, 3)}</dd>
        ${cpe != null ? `<dt>Cost per extra resolution</dt><dd>${fmt$(cpe)}</dd>` : ""}
        <dt>Cost per ticket</dt><dd>${fmt$(hybA)} → ${fmt$(hybB)}</dd>
        <dt>Runs</dt><dd>${a.n} and ${b.n}</dd>
      </dl>`;
  }

  // The Tableau dashboard embed lives in assets/tableau.js.

  // ---------- wire up
  // Let the insight card and chatbot (assets/insights.js, assets/answer.js) read the calculator's current inputs.
  if (window.B06) {
    B06.getH = () => humanCost().H;
    B06.getFee = () => Math.max(+$("fee").value || 0, 0);
    B06.getDomain = () => $("domain").value;
  }

  async function init() {
    const res = await fetch("assets/data.json");
    ROWS = (await res.json()).rows;
    fillUpgradeSelects();
    document.querySelectorAll("#inputs input, #inputs select").forEach((el) => el.addEventListener("input", () => { renderHero(); renderUpgrade(); }));
    $("fw-filter").addEventListener("change", renderTable);
    $("up-fw").addEventListener("change", fillModels);
    $("up-from").addEventListener("change", renderUpgrade);
    $("up-to").addEventListener("change", renderUpgrade);
    document.querySelectorAll("#setup-table th button").forEach((b) => b.addEventListener("click", () => {
      if (state.sortKey === b.dataset.k) state.asc = !state.asc; else { state.sortKey = b.dataset.k; state.asc = b.dataset.k === "label" || b.dataset.k === "hyb" || b.dataset.k === "C"; }
      renderTable();
    }));
    renderHero();
    let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(renderHero, 150); });
  }
  init();
})();
