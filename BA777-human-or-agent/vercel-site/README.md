# Human or Agent? front end (Vercel)

Static site plus one serverless function, built from the BA777 starter-kit layout. Copy and terms follow
`story/storyline.md` (sections 4 and 5).

```
index.html          page: hero, cost per ticket calculator, compare setups, upgrade check, Tableau dashboard, about, FAQ
assets/style.css
assets/app.js       all calculations run in the browser from assets/data.json
assets/data.json    export of BigQuery table ba-777-team06.dashboard.setup_domain (54 rows)
assets/tableau.js   Tableau embed (Cloud or Public); dashboard URLs are set at the top
assets/core.js      shared calculations from data.json (cost per ticket, break-even, upgrades) for insights and chat
assets/insights.js  Insight card, "Show me another insight", guided tour, Tableau mark-selection listener
assets/answer.js    offline chatbot: intent parser over data.json (models, frameworks, ticket types, human cost)
assets/voice.js     read-aloud (speechSynthesis), speaker toggle, mic (SpeechRecognition where supported)
assets/chat.js      chat widget: FAQ + offline answers; optional live Claude mode via api/chat.js
api/chat.js         POST /api/chat -> Claude (needs ANTHROPIC_API_KEY in Vercel)
package.json        "type": "module" so api/chat.js can use `export default`
.vercelignore       keeps internal files (_screens/, GUIDE_GAPS.md, DEPLOY_COMMANDS.md) off the live site
PROMPTS.md          every prompt used to build the site (AI-built badge)
GUIDE_GAPS.md       checklist against the professor's guide (https://ba777-dashboards.vercel.app/)
DEPLOY_COMMANDS.md  exact Git / GitHub / Vercel commands for Checkpoint 4 (not yet run)
```

## Deploy (Checkpoint 4)
Exact commands are in `DEPLOY_COMMANDS.md`. In short:
1. Paste the two dashboard URLs into `TABLEAU_URLS` in `assets/tableau.js` (see "Tableau embed").
   If the screenshots are in place, set `TABLEAU_SCREENSHOTS = true`.
2. Make this `site/` folder a Git repo, commit, and push it to a new **private** GitHub repo
   (GitHub Desktop, the github.com "New repository" page, or `gh repo create` if the GitHub CLI is installed).
3. vercel.com → Add New → Project → import the repo → Deploy. No build settings; framework preset "Other".
   If you push the whole project instead of just `site/`, set **Root Directory = `site`** in the import screen.
   Alternative without GitHub: `npx vercel` (preview) then `npx vercel --prod` from this folder.
4. Live chatbot (optional): add `ANTHROPIC_API_KEY` under Project Settings → Environment Variables, set a spending limit on the key,
   set `CHAT_ENDPOINT = "/api/chat"` in `assets/chat.js`, push. Switch it back to `""` after grading.
5. Run the pre-share checks below on the live URL.

## Tableau embed
The dashboard section embeds the live Tableau views with the Tableau Embedding API v3 `<tableau-viz>` web component,
never a static export. Tabs: "P1 · The decision" and "P2 · Is a pricier model worth it?" (fixed 1440 × 900 each).

**Where to paste the URLs:** `TABLEAU_URLS` at the top of `assets/tableau.js` (`dash1` = P1, `dash2` = P2). That is the only place.
Either of the two paths below works with no other code change.

**Path A: Tableau Cloud (MSBA Fall 2026 site; viewers must sign in)**
- Open each dashboard on Tableau Cloud and click **Share → Copy Link**
  (`https://<pod>.online.tableau.com/t/<site>/views/<Workbook>/<Dashboard>`). A link from the address bar
  (`.../#/site/<site>/views/...`) or the URL inside Share's embed code also works; the script converts it.
- The Embedding API script is loaded from the same pod (`<pod>.online.tableau.com/javascripts/api/tableau.embedding.3.latest.min.js`),
  as Tableau recommends.
- Sign-in caveat: Tableau Cloud has no anonymous access. Under the frame the page says "Sign in to the MSBA Tableau Cloud site to view
  the live dashboard." A signed-out viewer sees Tableau's sign-in page inside the frame, or nothing if the browser blocks third-party
  cookies (Safari by default). If the view is not interactive after 15 seconds, or Tableau reports a load error, the page switches to a
  fallback: the sign-in note, "Open the dashboard in Tableau Cloud" (opens a normal tab, where sign-in always works), "Try the live view
  here again", and the screenshot. The professor's guide says the shared site must not ask anyone to sign in, so Path A fails its
  incognito check for anyone outside the course site.

**Path B: Tableau Public (anyone can view)**
- In Tableau Desktop, open the workbook and use Server → Tableau Public → Save to Tableau Public (make local copies of any
  published data sources first). Open each dashboard on public.tableau.com and copy the URL
  (`https://public.tableau.com/views/<Workbook>/<Dashboard>`).
- For a public.tableau.com URL the page hides the sign-in note and loads the Public embedding script from public.tableau.com.
- Data in a Tableau Public viz can be downloaded unless that is turned off in the viz settings; the tables are aggregates only.
- Later edits on Tableau Cloud do not reach the Public copy; re-save to Public after changes.

**Size:** the dashboards are fixed at 1440 × 900 (a deliberate deviation from the guide's "Automatic" size). The page scales them to
the column width; on narrow screens it adds "Open it full size in Tableau".

**Fallback screenshots:** save `assets/dashboard-1.png` (P1) and `assets/dashboard-2.png` (P2), 1440 × 900 (or 2880 × 1800),
then set `TABLEAU_SCREENSHOTS = true` in `assets/tableau.js`. While it is `false` the page does not request them.

## Interactivity, offline chatbot and voice
Everything runs in the browser from `assets/data.json`; no keys, no build step, no extra services.

- **Insight card** (bottom left): updates when you click a bar in the calculator chart, a row in the setup table, a ticket type or
  framework, an upgrade pair, or the P1 / P2 tab. Each sentence is computed live with cost per ticket = C + (1 − R) × H at the
  calculator's current human cost per ticket, and refreshes when H changes. "Show me another insight" deals from a shuffled deck;
  "Take the tour" walks 5 steps (cheapest setup, framework matters, airline hardest, pricier model worth it?, speed and errors).
  For signed-in viewers of the live Tableau viz, selecting a mark (a setup, model, framework or upgrade) feeds the same card;
  without the viz this stays silent.
- **Chatbot** (`CHAT_ENDPOINT = ""`, offline): exact FAQ questions first, then `assets/answer.js`, which reads models, frameworks,
  ticket types and a human cost ("at $5") from the question and answers cost, compare, best / cheapest, break-even, upgrade verdicts,
  resolution rate, hardest ticket type, minutes and LLM errors. If it can't answer from the data it says so and offers 3 example
  questions. Live Claude mode is unchanged (see Deploy step 4).
- **Voice**: the speaker button on the card or in the chat header turns read-aloud on or off for both (remembered in
  localStorage, off by default). Speech starts only after a click or key press, stops on close, minimise or a new question, and
  reads money naturally ("1 dollar 95"). The mic button (Chrome, Edge) asks one question by voice; it is hidden where the
  browser has no speech recognition (Firefox, and Safari unless enabled). Chrome and Edge send mic audio to their own speech
  service to transcribe it.

## Pre-share checks (from the guide)
1. Open the live URL in a private / incognito window. Nobody should be asked to sign in (with Path A, the Tableau frame will; everything
   else must load). 
2. Open it on a phone. The dashboard is scaled to fit; check the tabs, the calculator and the chat button.
3. Confirm no names, emails or row-level personal records appear anywhere public. Aggregates only.
4. Ask the chatbot three questions a visitor would ask (for example: "Which setup is cheapest per ticket?", "Does the framework
   matter?", "When is a pricier model worth it?") and check each answer against the notebook.

## Run locally
`python -m http.server 8000` in this folder (on Windows, use the full path to a real Python, e.g. Anaconda's `python.exe`,
if `python` opens the Microsoft Store), then open http://localhost:8000. The chatbot stays in demo mode.
