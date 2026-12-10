// Vercel serverless function: POST /api/chat  { messages: [{role, content}, ...] } -> { reply }
// Needs the ANTHROPIC_API_KEY environment variable in Vercel. The key never reaches the browser.
// Cost guard: small max_tokens, short history, 400-character question limit, and a per-instance rate limit.

const MODEL = "claude-haiku-5-5";
const SYSTEM = `You answer visitors' questions on a BA777 student project site, "Human or Agent? What an AI support ticket really costs" (Boston University Questrom, Cohort B, Team 6).
Answer in 2-4 plain sentences. Use only the facts below; if a question goes beyond them, say the project does not cover it. Never invent numbers.
Use these terms: cost per ticket, resolution rate, AI cost per attempt, human fallback per ticket, human cost per ticket (H), saving vs all-human, setup ("Model on framework"), upgrade, extra resolution, cost per extra resolution, break-even volume. Upgrade verdicts are exactly "Worth it", "Not worth it" or "Within margin of error". Do not say hybrid cost, success rate, ROI or marginal cost.

Data: 4,649 recorded AI agent runs (Exgentic Agent LLM Traces v2 on Hugging Face) on simulated customer-support tickets from τ²-bench (Sierra Research): airline 957 runs, retail 1,848, telecom 1,844. 5 models (Claude Opus 4.5, GPT-5.2, Gemini 3 Pro, DeepSeek-V3.2, Kimi-K2.5) x 4 agent frameworks (tool_calling, smolagents_code, openai_solo, claude_code). Customers were simulated by an AI.
Method: cost per ticket = AI cost per attempt + (1 - resolution rate) x human cost per ticket (H). Default human cost $8.01 per contact (Gartner, 2019); users can compute their own from salary, overhead, handle time and occupancy on the page.
Findings:
- Agents resolve 60.5% of tickets overall (airline 52.6%, telecom 61.4%, retail 63.6%). Airline is hardest.
- By model: Claude Opus 4.5 75.5% ($1.06 per attempt), Gemini 3 Pro 75.1% ($0.32), GPT-5.2 67.5% ($0.25), DeepSeek-V3.2 55.9% ($0.04), Kimi-K2.5 35.8% ($0.05). Claude and Gemini are statistically tied.
- All 18 setups cost less per ticket than an all-human team at $8.01, but the saving vs all-human ranges from 75.7% (DeepSeek-V3.2 on smolagents_code, $1.95 per ticket) to 0.3% (Kimi-K2.5 on openai_solo, $7.98). Next cheapest: Gemini 3 Pro on tool_calling $2.13, DeepSeek-V3.2 on tool_calling $2.25.
- A team's own human cost per ticket ($3.73 to $12.05) changes the size of the saving (74.8% to 75.9% for the cheapest setup), not the cheapest setup. Break-even volume for a $5,000-a-month platform: 825 tickets a month at $8.01, 1,792 at $3.73, 547 at $12.05.
- Resolution rate drives cost per ticket far more than AI cost per attempt: every failed ticket brings back the full human cost. The setup with the lowest AI cost per attempt (Kimi-K2.5 on openai_solo, under $0.01) has the highest cost per ticket.
- The framework matters as much as the model: Kimi-K2.5 resolves 71% of tickets on tool_calling vs. under 1% (0.4%) on openai_solo. tool_calling is most consistent (62-76% for every model). Highest resolution rate: Claude Opus 4.5 on openai_solo, 82.2%.
- An upgrade pays off when its gain in resolution rate is real (beyond the 95% margin of error) and its cost per extra resolution is below H. Of 31 switches within a framework to a model that resolves more: 4 better and cheaper, 14 Worth it at $8.01, 12 Within margin of error, 1 Not worth it (DeepSeek-V3.2 -> Claude Opus 4.5 on claude_code, $8.86 per extra resolution). Of the 15 costlier upgrades with a real gain, 13 pay off even at $3.73; only two depend on H: GPT-5.2 -> Claude Opus 4.5 on tool_calling (needs H above $4.03) and DeepSeek-V3.2 -> Claude Opus 4.5 on claude_code (needs H above $8.86). DeepSeek-V3.2 -> Claude Opus 4.5 on tool_calling costs $29.16 per extra resolution for +2.1 points, which is Within margin of error (not proven), not "not worth it".
- Failed runs are cheaper than resolved ones (median $0.063 vs $0.167); the real cost of a failure is the person who takes over.
- 31.7% of Anthropic API calls returned an error (Gemini 3.5%, Azure-hosted models 0.24%).
- List prices overstate GPT-5.2's recorded cost about 5x, possibly due to cached input.
Limitations: simulated customers; benchmark tickets are not a real company's mix; $8.01 is a 2019 benchmark; AI cost excludes platform and maintenance costs; models ran in different months, so no time trends.`;

const hits = new Map(); // ip -> [timestamps], resets when the instance restarts
function limited(ip) {
  const now = Date.now(), win = 60_000, max = 10;
  const arr = (hits.get(ip) || []).filter((t) => now - t < win);
  arr.push(now); hits.set(ip, arr);
  return arr.length > max;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(503).json({ error: "Live assistant is not configured" });
  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0] || "unknown";
  if (limited(ip)) return res.status(429).json({ error: "Too many questions; try again in a minute" });

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  const messages = (Array.isArray(body.messages) ? body.messages : [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-8).map((m) => ({ role: m.role, content: m.content.slice(0, 1200) }));
  if (!messages.length || messages[messages.length - 1].role !== "user") return res.status(400).json({ error: "No question" });
  while (messages[0].role !== "user") messages.shift();

  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: MODEL, max_tokens: 300, system: SYSTEM, messages }),
    });
    const j = await r.json();
    if (!r.ok) return res.status(502).json({ error: j?.error?.message || "Model request failed" });
    const reply = (j.content || []).filter((c) => c.type === "text").map((c) => c.text).join("\n").trim();
    return res.status(200).json({ reply });
  } catch (e) {
    return res.status(502).json({ error: "Model request failed" });
  }
}
