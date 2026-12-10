// Shared data layer for the insight card and the offline chatbot (BA777 Team B06).
// Every number is computed here from assets/data.json with the site's formula, aggregated from sums:
//   resolution rate R = resolved ÷ runs, AI cost per attempt C = agent cost ÷ runs,
//   cost per ticket = C + (1 − R) × H, saving vs all-human = 1 − cost per ticket ÷ H.
// assets/app.js sets B06.getH / getFee / getDomain so answers use the calculator's current inputs.
window.B06 = (function () {
  const MIN_RUNS = 30, DEFAULT_H = 8.01;
  const MODELS = ["Claude Opus 4.5", "GPT-5.2", "Gemini 3 Pro", "DeepSeek-V3.2", "Kimi-K2.5"];
  const FRAMEWORKS = ["tool_calling", "smolagents_code", "openai_solo", "claude_code"];
  const DOMAINS = ["airline", "retail", "telecom"];
  const api = { rows: [], MIN_RUNS, DEFAULT_H, MODELS, FRAMEWORKS, DOMAINS };

  api.ready = fetch("assets/data.json").then((r) => r.json()).then((j) => { api.rows = j.rows; return j.rows; });
  api.H = () => { try { const h = api.getH ? api.getH() : DEFAULT_H; return isFinite(h) && h > 0 ? h : DEFAULT_H; } catch (e) { return DEFAULT_H; } };
  api.fee = () => { try { return api.getFee ? api.getFee() : 5000; } catch (e) { return 5000; } };

  // ---- formatting (same conventions as app.js)
  api.fmt$ = (v, d = 2) => (v < 0 ? "−$" : "$") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  api.pct = (v, d = 1) => (100 * v).toFixed(d) + "%";
  api.int = (v) => Math.round(v).toLocaleString("en-US");
  api.setupName = (m, f) => m + " on " + f;

  // ---- aggregation from sums. filter: { m, f, d } (any may be omitted)
  function sum(filter) {
    const a = { n: 0, r: 0, c: 0, calls: 0, err: 0, mins: 0, tr: 0 };
    for (const x of api.rows) {
      if (filter.m && x.m !== filter.m) continue;
      if (filter.f && x.f !== filter.f) continue;
      if (filter.d && x.d !== filter.d) continue;
      a.n += x.n; a.r += x.r; a.c += x.c; a.calls += x.calls || 0; a.err += x.err || 0;
      if (x.f !== "openai_solo") { a.mins += x.mins; a.tr += x.tr; }   // openai_solo timer is unreliable
    }
    return a;
  }
  // Full metrics for any slice at human cost H.
  api.stats = function (filter, H = api.H()) {
    const a = sum(filter || {});
    if (!a.n) return null;
    const R = a.r / a.n, C = a.c / a.n, cpt = C + (1 - R) * H;
    return {
      ...filter, n: a.n, R, C, H, cpt, fallback: (1 - R) * H, save: 1 - cpt / H,
      moe: 1.96 * Math.sqrt((R * (1 - R)) / a.n),
      beH: R > 0 ? C / R : Infinity,                       // break-even human cost: cheaper than all-human once H > C ÷ R
      minsPerRes: a.tr ? a.mins / a.tr : null,             // minutes per resolved ticket (null when not timed)
      errRate: a.calls ? a.err / a.calls : null,           // LLM error rate = error calls ÷ LLM calls
    };
  };
  // All setups (model × framework) for an optional domain / framework / model filter.
  api.setups = function (filter = {}, H = api.H(), minRuns = MIN_RUNS) {
    const out = [];
    for (const m of MODELS) for (const f of FRAMEWORKS) {
      if (filter.m && filter.m !== m) continue;
      if (filter.f && filter.f !== f) continue;
      const s = api.stats({ m, f, d: filter.d }, H);
      if (s && s.n >= minRuns) { s.label = api.setupName(m, f); out.push(s); }
    }
    return out;
  };
  api.exists = (m, f) => api.rows.some((x) => x.m === m && x.f === f);
  api.frameworksFor = (m) => FRAMEWORKS.filter((f) => api.exists(m, f));
  // Per-domain resolution rates for a slice, hardest first.
  api.byDomain = function (filter = {}) {
    return DOMAINS.map((d) => ({ d, s: api.stats({ ...filter, d }) })).filter((x) => x.s).sort((a, b) => a.s.R - b.s.R);
  };
  // Break-even volume for the cheapest setup (or a given setup): CEIL(platform ÷ (H − cost per ticket)).
  api.breakEvenVolume = (cpt, H = api.H(), fee = api.fee()) => (H - cpt > 0 ? Math.ceil(fee / (H - cpt)) : Infinity);

  // ---- upgrade check: same rules as the site's upgrade checker (app.js renderUpgrade)
  api.upgrade = function (f, from, to, H = api.H()) {
    const a = api.stats({ m: from, f }, H), b = api.stats({ m: to, f }, H);
    if (!a || !b || a.n < MIN_RUNS || b.n < MIN_RUNS || from === to) return null;
    const dR = b.R - a.R, dC = b.C - a.C;
    const margin = 1.96 * Math.sqrt((a.R * (1 - a.R)) / a.n + (b.R * (1 - b.R)) / b.n);
    const sig = Math.abs(dR) > margin;
    const ext = (100 * Math.abs(dR)).toFixed(1), mg = (100 * margin).toFixed(1);
    let verdict, text, cpe = null;
    if (dR <= 0 && dC >= 0) { verdict = "Not an upgrade"; text = `Not an upgrade. ${to} resolves ${dR === 0 ? "the same share of" : "fewer"} tickets on ${f}.`; }
    else if (dR >= 0 && dC <= 0) { verdict = "Better and cheaper"; text = `Better and cheaper. ${to} resolves more and costs less per attempt on ${f}. Switch.`; }
    else if (dR > 0) {
      cpe = dC / dR;
      if (cpe < H) { verdict = "Worth it"; text = `Worth it. On ${f}, ${to} resolves ${ext} more tickets in 100 for ${api.fmt$(cpe)} per extra resolution, below your ${api.fmt$(H)} human cost per ticket.`; }
      else { verdict = "Not worth it"; text = `Not worth it. On ${f}, each extra resolution costs ${api.fmt$(cpe)}, above your ${api.fmt$(H)} human cost per ticket. It pays off once H is above ${api.fmt$(cpe)}.`; }
    } else { verdict = "Not an upgrade"; text = `Not an upgrade. ${to} resolves fewer tickets on ${f}, though it costs ${api.fmt$(-dC, 3)} less per attempt.`; }
    if (!sig && dR > 0) { verdict = "Within margin of error"; text = `Within margin of error. On ${f}, the gain of ${ext} points from ${from} to ${to} is smaller than ±${mg} points, so it is not proven.`; }
    return { f, from, to, a, b, dR, dC, margin, sig, cpe, verdict, text };
  };
  // Every switch within a framework to a model that resolves more (the notebook's 31), with verdicts at H.
  api.allSwitches = function (H = api.H()) {
    const out = [];
    for (const f of FRAMEWORKS) for (const from of MODELS) for (const to of MODELS) {
      const u = api.upgrade(f, from, to, H);
      if (u && u.dR > 0) out.push(u);
    }
    return out;
  };
  return api;
})();
