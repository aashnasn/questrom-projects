# Guide gaps: site/ vs. the BA777 dashboards guide

Source: https://ba777-dashboards.vercel.app/ (sections #overview, #tableau, #looker, #python, #how-to: build steps per tool,
team site starter kit, Vercel deploy, chatbot, Firebase alternative, custom domain, pre-share checklist). Read 2026-12-04.
Status: **yes** = met, **partial**, **no** = not met. Updated in the final site phase (storyline applied, 2026-12-04).

## The big one: Tableau Cloud vs. the guide

The guide's whole premise is a **public dashboard that needs no sign-in**. Its three routes are Tableau Public, Looker Studio
(Unlisted) and Python + Plotly. On Tableau it says, in substance:

- Tableau Cloud **always requires sign-in, so it cannot be the public link**. To move from the class Cloud site: download the
  workbook, open it in Tableau Desktop / Public Edition, make local copies of published data sources, then
  Server → Tableau Public → Save to Tableau Public.
- Tableau Public embed: `https://public.tableau.com/views/<Workbook>/<Dashboard>?:showVizHome=no&:embed=true` in a plain
  `<iframe width="100%" height="880" loading="lazy" allowfullscreen>`, dashboard size **Automatic**.
- Pre-share check 1: open the site in a private window; if anyone is asked to sign in, sharing is wrong ("Tableau: must be public
  Tableau Public, not the class Cloud site").
- Tableau Public has no BigQuery connector (use CSV / Google Sheet) and its data can be downloaded, so publish aggregates only.

Looker (for contrast): Unlisted link + File → Embed report, iframe with a `sandbox` attribute; first load is slow and queries
bill the owner's project. The guide never mentions the Embedding API or `<tableau-viz>`; we use it because it gives load events
for a fallback, and it works the same for a Tableau Public URL.

**Status:** both paths are now supported with no code change (README "Tableau embed", Path A Cloud / Path B Public).
A public.tableau.com URL hides the sign-in note and loads the Public embedding script. **Decision still open (user):** with a Tableau Cloud URL the site fails the guide's check 1 for any visitor outside the
MSBA site. Options: (a) keep Cloud only and accept the sign-in wall (fallback screenshot shown to everyone else);
(b) also publish a **Tableau Public copy** and paste that URL into `TABLEAU_URLS` (no code change; the embed detects
public.tableau.com). Note (b) means teammates' later Cloud edits must be re-saved to Public, and the 1440 × 900 fixed size
should ideally become Automatic or the page will keep scaling it.

## Checklist

| # | Guide requirement / convention | Status | What changed / still to do |
|---|---|---|---|
| 1 | One small static site from the starter kit (`index.html`, `assets/` style + image + `chat.js`, `api/chat.js`) | yes | Same layout; added `assets/tableau.js`. |
| 2 | Replace starter text, image (`assets/hero.png`) and iframe `src` with the team's own | yes | Storyline copy applied (hero, all section headlines/subheads, calculator, upgrade check, embed, FAQ, glossary terms). Instead of a photo, the hero has a small hand-made CSS bar figure ($1.95 cheapest setup vs $8.01 all-human); no AI images. |
| 3 | Dashboard embedded with one embed, alongside text, images and chatbot | yes (URLs pending) | `<tableau-viz>` embed, tabs "P1 · The decision" / "P2 · Is a pricier model worth it?", one config point (`TABLEAU_URLS`, Cloud or Public). URLs still empty. |
| 4 | Viewers need no sign-in | **no with Cloud / yes with Public** | Depends on the URL pasted. Cloud: sign-in note under the frame + fallback. Public: no sign-in. |
| 5 | Tableau: dashboard size Automatic | no (deliberate) | **Deliberate deviation:** both dashboards are fixed 1440 × 900 so the layout the storyline planned (BAN row, chart widths) stays exact. The page scales them to the column width and offers "Open it full size in Tableau" on small screens. |
| 6 | Embed sizing: width 100%, height ~880, check on a phone, raise height if cut off | yes (changed) | Width 100% of column, height follows the 1440:900 ratio; tested at 1024 px and 375 px, no horizontal scroll. At 375 px the dashboard is ~25% scale (readable overview only; link to full size shown). |
| 7 | `loading="lazy"` / `allowfullscreen` on the embed | yes (changed) | Viz is created only when the section nears the viewport (IntersectionObserver). Full screen: via the "Open it full size" / "Open the dashboard" link (toolbar hidden). |
| 8 | Publish aggregates only; no names, emails or row-level personal data in public tools | yes | data.json is 54 setup × domain aggregate rows. Dashboard data is Agent 2's; confirm it has no row-level personal data if a Public copy is made. |
| 9 | Tableau Public data can be downloaded unless disabled | n/a now | If a Public copy is made, consider turning off "Allow access" to data in viz settings. |
| 10 | Host on GitHub, deploy on Vercel (Add New → Project, no build settings) | not yet | Final phase. README deploy steps kept. Not pushed or deployed (out of scope). |
| 11 | URL `https://<project-name>.vercel.app`; optional custom domain | not yet | Final phase. |
| 12 | Chatbot demo mode answers from an FAQ in `assets/chat.js`; edit questions to match the project | yes | 6 FAQs in glossary terms (cheapest setup, Kimi 71% vs. under 1%, framework, upgrades 4/14/12/1, break-even volume 825/1,792/547, data). "Ask about the numbers" section opens it. `api/chat.js` facts aligned (DeepSeek → Claude Opus $29.16 now "Within margin of error", not "not worth it"). |
| 13 | Real model: `ANTHROPIC_API_KEY` in Vercel env vars, `CHAT_ENDPOINT = "/api/chat"`, key stays server-side | yes (ready) | `api/chat.js` reads the env var; `CHAT_ENDPOINT` is `""` (demo). No key added. Guide names no model; ours uses `claude-haiku-5-5`. |
| 14 | Cost controls: spending limit on the key, small `max_tokens`, consider reverting to demo after grading | partial | `max_tokens: 300`, 8-message history, 400-char input, per-IP rate limit in code. Spending limit is set in the Anthropic console by whoever owns the key (user action). README says revert after grading. |
| 15 | Firebase alternative: static only, chatbot stays demo | n/a | Using Vercel. |
| 16 | Pre-share 1: private/incognito window, nobody asked to sign in | **no** (Cloud) | Fails by design with Cloud; passes for everything else on the page. Re-test after deploy. |
| 17 | Pre-share 2: check on a phone | partial | Done locally at 375 px (emulated). Re-test on a real phone after deploy. |
| 18 | Pre-share 3: no personal data in public tools | yes | See row 8. |
| 19 | Pre-share 4: ask the chatbot three visitor questions, fix wrong answers | partial | Demo answers checked against data.json and the storyline; re-run on the live URL (and with the live model, if enabled). |
| 20 | (Ours, not the guide) AI-built badge: every prompt listed in PROMPTS.md | yes | Badge in the page footer; PROMPTS.md has Session 1 and Session 2 (manager + four subagents). |
| 21 | (Ours) Numbers on the page match the notebook | yes | Re-checked from data.json: 4,649 runs, 60.5%; $1.95 / 75.7%; $7.98 / 0.3%; Kimi 71.5% vs 0.4%; break-even 825 (1,792 / 547); upgrade checker reproduces 4 better and cheaper / 14 worth it / 12 within margin / 1 not worth it at $8.01; $4.03 and $8.86 thresholds. |

## Tableau Cloud embed: how it behaves for a signed-out viewer (research)

- **Script host.** Tableau's docs say to load the Embedding API from the same Tableau instance that hosts the views; for Cloud
  that is the pod, e.g. `https://10ax.online.tableau.com/javascripts/api/tableau.embedding.3.latest.min.js`, loaded as
  `type="module"`. The public.tableau.com copy works too but is meant for Tableau Public. `tableau.js` builds the script URL from
  the origin of the configured dashboard URL, so it picks the right pod automatically.
- **Signed out.** Tableau redirects the view request to its sign-in page, inside the embed frame. The viewer can sign in there
  and the session is cached until sign-out or expiry. There is no guest access on Tableau Cloud.
- **Third-party cookies.** Tableau's docs state browsers must allow third-party cookies for embedded sign-in (the session cookie
  is third-party inside our page). Safari blocks them by default, so sign-in inside the frame can fail or loop; Firefox's cookie
  partitioning means a sign-in in another tab is not seen by the embed; Chrome currently still allows them by default (user
  settings and incognito block them). Tableau's fix for real products is Connected Apps (JWT), which needs site-admin setup
  and a server, not possible on a course site. Practical consequence: "Open the dashboard in Tableau Cloud" (first-party tab)
  is the reliable path for signed-out viewers.
- **Events.** `firstinteractive` fires when the viz is ready (fires for a signed-in or public view; tested live with the guide's
  Tableau Public demo). `vizloaderror` exists (since v3.6, payload `errorCode`, e.g. `auth-failed`), but it mainly covers
  connected-app/token failures; a plain sign-in redirect doesn't reliably raise it. So `tableau.js` listens to both **and** uses a
  15-second timeout: no `firstinteractive` in time → switch to the fallback. Tested: a nonexistent Cloud view fell back after 15 s
  with the sign-in note, the open link (address-bar URL converted to `/t/<site>/views/...`) and a retry button.

## What the embed does (summary)

- Config: `TABLEAU_URLS = { dash1, dash2 }` and `TABLEAU_SCREENSHOTS` at the top of `assets/tableau.js` (TEAM comments).
- Tabs "P1 · The decision" / "P2 · Is a pricier model worth it?" (ARIA tabs, arrow keys); each viz created once and kept, so switching back is instant.
- Always the live view (`<tableau-viz src=...>`, toolbar and Tableau tab bar hidden), never a static export.
- Fixed 1440 × 900 scaled to the column width; on narrow screens a "shrunk to fit, open full size" link appears.
- Fallback states: URL empty → "link coming soon" note; load failure / not signed in → sign-in note, "Open the dashboard in
  Tableau Cloud" button, "Try the live view here again" button, screenshot (only if `TABLEAU_SCREENSHOTS = true` and the
  image actually loads; never a broken-image icon, no 404 requests while the flag is false).

## Still waiting

- Dashboard URLs (Cloud, or Public if the user chooses Path B).
- Screenshots `site/assets/dashboard-1.png` (P1) and `site/assets/dashboard-2.png` (P2), 1440 × 900 or 2x; then set
  `TABLEAU_SCREENSHOTS = true` in `assets/tableau.js`.
- Team member names in the footer (`TEAM:` comment in index.html).
- Checkpoint 4: GitHub + Vercel deploy (commands in DEPLOY_COMMANDS.md, not run) and the pre-share checks on the live URL.
