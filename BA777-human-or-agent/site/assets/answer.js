// Offline question answering over assets/data.json (BA777 Team B06).
// A small intent parser: finds models, frameworks, ticket types and a human cost in the question, picks an
// intent from keywords, and builds the answer from B06 (assets/core.js). It never invents numbers: when it
// can't answer from the data it returns null and the chat says so.
(function () {
  const B = window.B06;
  const ALIASES = {
    // frameworks are matched (and removed) first so "claude_code" isn't read as the model "Claude"
    f: [
      ["claude_code", ["claude_code", "claude code", "claude-code", "claudecode"]],
      ["tool_calling", ["tool_calling", "tool calling", "tool-calling", "toolcalling", "tool call", "tools"]],
      ["smolagents_code", ["smolagents_code", "smolagents code", "smolagents", "smol agents", "smolagent", "smol"]],
      ["openai_solo", ["openai_solo", "openai solo", "openai-solo", "open ai solo", "solo"]],
    ],
    m: [
      ["Claude Opus 4.5", ["claude opus 4.5", "claude-opus-4.5", "claude opus", "opus 4.5", "opus", "claude", "anthropic"]],
      ["GPT-5.2", ["gpt-5.2", "gpt 5.2", "gpt5.2", "gpt-5", "gpt 5", "gpt5", "gpt", "chatgpt", "openai"]],
      ["Gemini 3 Pro", ["gemini 3 pro", "gemini-3-pro", "gemini 3", "gemini", "google"]],
      ["DeepSeek-V3.2", ["deepseek-v3.2", "deepseek v3.2", "deepseek v3", "deepseek", "deep seek"]],
      ["Kimi-K2.5", ["kimi-k2.5", "kimi k2.5", "kimi k2", "kimi", "moonshot"]],
    ],
    d: [
      ["airline", ["airlines", "airline", "flights", "flight", "travel"]],
      ["retail", ["retail", "shopping", "shop", "store", "e-commerce", "ecommerce"]],
      ["telecom", ["telecommunications", "telecoms", "telecom", "telco", "phone company", "mobile"]],
    ],
  };
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  // Find every entity of one kind, in the order it appears; matched text is blanked out.
  function take(text, list) {
    const hits = [];
    for (const [name, words] of list) {
      for (const w of words) {
        const re = new RegExp("(^|[^a-z0-9])" + esc(w) + "(?![a-z0-9])", "g");
        let m;
        while ((m = re.exec(text))) {
          const at = m.index + m[1].length;
          hits.push({ name, at });
          text = text.slice(0, at) + " ".repeat(w.length) + text.slice(at + w.length);
        }
      }
    }
    hits.sort((a, b) => a.at - b.at);
    const names = [];
    for (const h of hits) if (!names.includes(h.name)) names.push(h.name);
    return { names, text };
  }

  // Parse a question (or a Tableau mark's text) into entities.
  B.parse = function (q) {
    let t = " " + String(q).toLowerCase().replace(/[’']/g, "'").replace(/[·]/g, " ") + " ";
    const f = take(t, ALIASES.f); t = f.text;
    const m = take(t, ALIASES.m); t = m.text;
    const d = take(t, ALIASES.d); t = d.text;
    // Human cost: "$5", "5 dollars", "h = 5", "at 6.50"
    let H = null;
    const hm = t.match(/\$\s?(\d+(?:\.\d+)?)(?![\d,])/) || t.match(/(\d+(?:\.\d+)?)\s*(?:dollars?|usd|bucks)\b/) ||
               t.match(/\bh\s*(?:=|is|of)?\s*(\d+(?:\.\d+)?)(?![\d,])/) || t.match(/\bat\s+(\d+(?:\.\d+)?)(?![\d,%])/);
    if (hm) H = +hm[1];
    return { models: m.names, frameworks: f.names, domains: d.names, H, text: t };
  };

  const has = (t, words) => words.some((w) => new RegExp("(^|[^a-z])" + w).test(t));
  const fmt$ = B.fmt$, pct = B.pct;
  const atH = (H) => `at ${fmt$(H)} per human ticket`;
  const onDomain = (d) => (d ? ` on ${d} tickets` : "");

  function noSetup(m, f) {
    const fw = B.frameworksFor(m);
    return `There are no recorded runs for ${m} on ${f}. ${m} was tested on ${fw.join(" and ")}.`;
  }
  function setupLine(s, d) {
    return `${s.label}${onDomain(d)}: ${fmt$(s.cpt)} per ticket ${atH(s.H)}, a ${pct(s.save)} saving vs all-human. Resolution rate ${pct(s.R)} (±${(100 * s.moe).toFixed(1)} points) over ${B.int(s.n)} runs; AI cost per attempt ${fmt$(s.C, 3)}, human fallback per ticket ${fmt$(s.fallback)}.`;
  }
  function rankLine(list, n = 3) {
    return list.slice(0, n).map((s, i) => `${i + 1}. ${s.label}, ${fmt$(s.cpt)}`).join("; ");
  }

  // ---- intents
  function costOfSetup(m, f, d, H) {
    if (!B.exists(m, f)) return noSetup(m, f);
    const s = B.stats({ m, f, d }, H);
    if (!s || s.n < B.MIN_RUNS) return `${B.setupName(m, f)} has only ${s ? s.n : 0} runs${onDomain(d)}, fewer than the 30 the site needs to report it.`;
    s.label = B.setupName(m, f);
    return setupLine(s, d) + ` It costs less than an all-human team once a human ticket costs more than ${fmt$(s.beH)}.`;
  }
  function modelSummary(m, d, H) {
    const s = B.stats({ m, d }, H);
    const list = B.setups({ m, d }, H).sort((a, b) => a.cpt - b.cpt);
    if (!s || !list.length) return null;
    const best = list[0], worst = list[list.length - 1];
    return `${m}${onDomain(d)}, all its frameworks pooled: resolution rate ${pct(s.R)}, AI cost per attempt ${fmt$(s.C, 3)}, ${fmt$(s.cpt)} per ticket ${atH(H)}. Its cheapest setup is ${best.label} at ${fmt$(best.cpt)}` +
      (list.length > 1 ? `; its most expensive is ${worst.label} at ${fmt$(worst.cpt)}.` : ".");
  }
  function frameworkSummary(f, d, H) {
    const list = B.setups({ f, d }, H);
    if (!list.length) return null;
    const byR = [...list].sort((a, b) => a.R - b.R), byC = [...list].sort((a, b) => a.cpt - b.cpt);
    const s = B.stats({ f, d }, H);
    let t = `On ${f}${onDomain(d)}, resolution rates run from ${pct(byR[0].R)} (${byR[0].m}) to ${pct(byR[byR.length - 1].R)} (${byR[byR.length - 1].m}). Cheapest: ${byC[0].label} at ${fmt$(byC[0].cpt)} per ticket ${atH(H)}.`;
    if (s.minsPerRes != null) t += ` ${pct(s.errRate)} of LLM calls returned an error; ${s.minsPerRes.toFixed(1)} minutes per resolved ticket.`;
    else t += ` ${pct(s.errRate)} of LLM calls returned an error; its timer is unreliable, so no minutes are reported.`;
    return t;
  }
  function best(p, H) {
    const d = p.domains[0], f = p.frameworks[0], m = p.models[0];
    const list = B.setups({ d, f, m }, H).sort((a, b) => a.cpt - b.cpt);
    if (!list.length) return null;
    const topR = [...list].sort((a, b) => b.R - a.R)[0];
    let t = `Lowest cost per ticket${onDomain(d)}${f ? " on " + f : ""}${m ? " for " + m : ""} ${atH(H)}: ${rankLine(list)}.`;
    t += ` Highest resolution rate: ${topR.label}, ${pct(topR.R)}.`;
    if (d) { const small = B.setups({ d, f, m }, H, 0).length - list.length; if (small > 0) t += ` (${small} setup${small > 1 ? "s" : ""} with fewer than 30 ${d} runs left out.)`; }
    return t;
  }
  function compare(p, H) {
    const d = p.domains[0];
    if (p.models.length >= 2) {
      const f = p.frameworks[0];
      const rows = p.models.slice(0, 3).map((m) => {
        if (f && !B.exists(m, f)) return `${m}: no runs on ${f}`;
        const s = B.stats({ m, f, d }, H);
        return `${m}${f ? " on " + f : ""}: resolution rate ${pct(s.R)}, AI cost per attempt ${fmt$(s.C, 3)}, ${fmt$(s.cpt)} per ticket`;
      });
      const scope = [f ? "on " + f : "all frameworks pooled", d ? d + " tickets" : ""].filter(Boolean).join(", ");
      const short = (x) => x.split(/[ -]/)[0];
      return `Compared ${scope}, ${atH(H)}: ${rows.join("; ")}.` +
        (f ? "" : ` Each model ran on different frameworks, so also compare on one framework, e.g. "compare ${short(p.models[0])} vs ${short(p.models[1])} on tool_calling".`);
    }
    if (p.frameworks.length >= 2) {
      return p.frameworks.slice(0, 3).map((f) => frameworkSummary(f, d, H)).join(" ");
    }
    return null;
  }
  function breakEven(p, H) {
    const m = p.models[0], f = p.frameworks[0], d = p.domains[0];
    if (m && f) {
      if (!B.exists(m, f)) return noSetup(m, f);
      const s = B.stats({ m, f, d }, H);
      const vol = B.breakEvenVolume(s.cpt, H);
      return `${B.setupName(m, f)}${onDomain(d)} costs less than an all-human team once a human ticket costs more than ${fmt$(s.beH)} (AI cost per attempt ${fmt$(s.C, 3)} ÷ resolution rate ${pct(s.R)}). ${atH(H)[0].toUpperCase() + atH(H).slice(1)} and a ${fmt$(B.fee(), 0)}-a-month platform, it pays for itself at ${isFinite(vol) ? B.int(vol) + " tickets a month" : "no volume (it is not cheaper per ticket)"}.`;
    }
    const all = B.setups({ d, m, f }, H).sort((a, b) => a.beH - b.beH);
    if (!all.length) return null;
    const cheapest = [...all].sort((a, b) => a.cpt - b.cpt)[0];
    const under1 = all.filter((s) => s.beH < 1).length;
    const vol = B.breakEvenVolume(cheapest.cpt, H);
    return `Break-even human cost${onDomain(d)}${m ? " for " + m : ""}${f ? " on " + f : ""}: from ${fmt$(all[0].beH)} (${all[0].label}) to ${fmt$(all[all.length - 1].beH)} (${all[all.length - 1].label}); ${under1} of ${all.length} setups pay off below $1. With the cheapest setup (${cheapest.label}) and a ${fmt$(B.fee(), 0)}-a-month platform, the break-even volume ${atH(H)} is ${isFinite(vol) ? B.int(vol) + " tickets a month" : "never reached"}.`;
  }
  function upgrade(p, H) {
    const [from, to] = p.models;
    const fws = p.frameworks.length ? p.frameworks : B.FRAMEWORKS;
    const res = fws.map((f) => B.upgrade(f, from, to, H)).filter(Boolean);
    if (!res.length) {
      const f = p.frameworks[0];
      return f ? `${from} and ${to} were not both tested on ${f}, so there is no upgrade to check there.` : `${from} and ${to} were never tested on the same framework.`;
    }
    if (res.length === 1) {
      const u = res[0];
      return `${u.text} (At ${fmt$(H)} per human ticket; resolution rate ${pct(u.a.R)} → ${pct(u.b.R)}, AI cost per attempt ${fmt$(u.a.C, 3)} → ${fmt$(u.b.C, 3)}.)`;
    }
    return `${from} → ${to} ${atH(H)}, by framework: ` + res.map((u) => `${u.f}: ${u.verdict}${u.cpe != null && u.verdict !== "Within margin of error" ? ` (${fmt$(u.cpe)} per extra resolution)` : ""}`).join("; ") + ".";
  }
  function upgradeOverview(H) {
    const all = B.allSwitches(H), c = (v) => all.filter((u) => u.verdict === v).length;
    return `${atH(H)[0].toUpperCase() + atH(H).slice(1)}, of ${all.length} switches within a framework to a model that resolves more: ${c("Better and cheaper")} better and cheaper, ${c("Worth it")} Worth it, ${c("Within margin of error")} Within margin of error, ${c("Not worth it")} Not worth it. Ask about a pair, e.g. "is GPT-5.2 → Claude Opus 4.5 on tool_calling worth it".`;
  }
  function domains(p, H) {
    const m = p.models[0], f = p.frameworks[0];
    const list = B.byDomain({ m, f });
    let t = `Resolution rate by ticket type${m ? " for " + m : ""}${f ? " on " + f : ""}: ` + list.map((x) => `${x.d} ${pct(x.s.R)}`).join(", ") + ` (${list[0].d} is hardest).`;
    if (!m && !f) {
      const hardest = B.MODELS.filter((mm) => B.byDomain({ m: mm })[0].d === "airline").length;
      t += ` Airline is the hardest ticket type for ${hardest} of ${B.MODELS.length} models.`;
    }
    return t;
  }
  function speed(p) {
    const m = p.models[0], f = p.frameworks[0];
    if (f === "openai_solo") return "openai_solo's timer is unreliable in the source data, so the project reports no minutes for it.";
    if (m && f) { const s = B.stats({ m, f }); return s.minsPerRes == null ? null : `${B.setupName(m, f)} takes ${s.minsPerRes.toFixed(1)} minutes per resolved ticket.`; }
    const fws = B.FRAMEWORKS.filter((x) => x !== "openai_solo").map((x) => ({ x, s: B.stats({ f: x, m }) })).filter((o) => o.s && o.s.minsPerRes != null).sort((a, b) => b.s.minsPerRes - a.s.minsPerRes);
    return `Minutes per resolved ticket${m ? " for " + m : ""}: ` + fws.map((o) => `${o.x} ${o.s.minsPerRes.toFixed(1)}`).join(", ") + ". openai_solo is left out (unreliable timer). Speed doesn't enter cost per ticket.";
  }
  function errors(p) {
    const m = p.models[0], f = p.frameworks[0];
    if (m && f) { if (!B.exists(m, f)) return noSetup(m, f); const s = B.stats({ m, f }); return `${pct(s.errRate)} of ${B.setupName(m, f)}'s LLM calls returned an error. Errors are retried inside the run, so they cost time, not resolution.`; }
    const all = B.stats({ m, f });
    const top = B.setups({ m, f }).sort((a, b) => b.errRate - a.errRate)[0];
    return `${pct(all.errRate)} of LLM calls${m ? " by " + m : ""}${f ? " on " + f : ""} returned an error. Highest: ${top.label} at ${pct(top.errRate)}. Errors are retried inside the run, so they cost time, not resolution.`;
  }
  function resolution(p, H) {
    const m = p.models[0], f = p.frameworks[0], d = p.domains[0];
    if (m && f && !B.exists(m, f)) return noSetup(m, f);
    const s = B.stats({ m, f, d }, H);
    if (!s) return null;
    const who = m && f ? B.setupName(m, f) : m || (f ? "Setups on " + f : "All setups");
    return `${who}${onDomain(d)}: resolution rate ${pct(s.R)} (±${(100 * s.moe).toFixed(1)} points) over ${B.int(s.n)} runs.`;
  }

  // Main entry: returns an answer string, or null when the question is outside what the data can answer.
  B.answer = function (q) {
    if (!B.rows.length) return null;
    const p = B.parse(q), t = p.text;
    const H = p.H && p.H >= 0.5 && p.H <= 200 ? p.H : B.H();
    const [m] = p.models, [f] = p.frameworks, [d] = p.domains;
    const any = p.models.length || p.frameworks.length || p.domains.length;

    if (has(t, ["help", "what can you", "what do you know", "how do i use"])) return null;
    if (p.models.length >= 2 && has(t, ["worth", "upgrad", "switch", "move", "go from", "→", "->", " to "]) && !has(t, ["compar", " vs", "versus", "differen", "better than"])) return upgrade(p, H);
    if (has(t, ["break-even", "break even", "breakeven", "breaks even", "pay off", "pays off", "pays for itself", "threshold"])) return breakEven(p, H);
    if (has(t, ["compar", " vs", "versus", "differen", "better than"]) || (p.models.length >= 2 && !has(t, ["cost", "price"]))) { const a = compare(p, H); if (a) return a; }
    if (has(t, ["worth", "upgrad", "pricier", "expensive model", "stronger model"]) && p.models.length < 2) return upgradeOverview(H);
    if (has(t, ["hardest", "easiest", "toughest", "ticket type", "domain"]) && !(m && f)) return domains(p, H);
    if (has(t, ["minute", "speed", "slow", "fast", "how long", "time to"])) { const a = speed(p); if (a) return a; }
    if (has(t, ["error", "fail call", "reliab", "crash"])) return errors(p);
    if (has(t, ["best", "cheapest", "lowest", "top", "recommend", "which model", "which setup", "which framework", "winner"])) { const a = best(p, H); if (a) return a; }
    if (has(t, ["resolution", "resolve", "success", "solve"]) && any) return resolution(p, H);
    if (m && f) return costOfSetup(m, f, d, H);
    if (m) return modelSummary(m, d, H);
    if (f) return frameworkSummary(f, d, H);
    if (d) return best(p, H);
    if (p.H && has(t, ["cost", "per ticket", "how much", "saving", "save"])) return best(p, H);
    return null;
  };
  B.suggestions = [
    "Cost for GPT-5.2 on tool_calling at $5",
    "Compare Kimi vs Gemini",
    "Which model is best for airline?",
    "Break-even for Claude Opus on claude_code",
    "Is GPT-5.2 → Claude Opus 4.5 on tool_calling worth it at $6?",
  ];
})();
