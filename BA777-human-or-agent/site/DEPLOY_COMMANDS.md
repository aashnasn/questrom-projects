# Deploy commands (Checkpoint 4): prepared, NOT run

Run these only after the user approves Checkpoint 4. Nothing here has been executed. Commands assume Git Bash (or any shell)
opened in the `site/` folder. Git is installed on this machine; the GitHub CLI (`gh`) is **not**, so step 2 shows both the
web route and the `gh` route.

## 0. Before committing
- DONE (Dec 5): Tableau Cloud view URLs are in `TABLEAU_URLS` (P1Thedecision, P2Isapriciermodelworthit). To switch to a
  Tableau Public copy later, replace just those two strings.
- DONE: `assets/dashboard-1.png` / `dashboard-2.png` (1200 × 1100, 8-chart version) are in place; `TABLEAU_SCREENSHOTS = true`.
- Leave `CHAT_ENDPOINT = ""` in `assets/chat.js` unless the live chatbot is wanted (then see step 4).
- Never commit an API key. The key lives only in Vercel's environment variables.

## 1. Local Git repo
```bash
cd site
git init -b main
git add .
git status            # check: no .env, no keys; _screens/ is included in Git but not deployed (.vercelignore)
git commit -m "Human or Agent? site: Tableau embed, storyline copy, chatbot FAQ"
```

## 2. GitHub repo (private) and push
Option A, web (no CLI needed):
1. github.com → New repository → name `b06-human-or-agent` → **Private** → do not add a README → Create.
2. Then:
```bash
git remote add origin https://github.com/<github-user>/b06-human-or-agent.git
git push -u origin main
```

Option B, GitHub CLI (install from https://cli.github.com first, then `gh auth login`):
```bash
gh repo create b06-human-or-agent --private --source=. --remote=origin --push
```

(GitHub Desktop, which is installed, also works: File → Add local repository → `site/` → Publish repository → keep "private" ticked.)

## 3. Vercel
Option A, import from GitHub (recommended; every push redeploys):
1. vercel.com → sign in with GitHub → Add New → Project → import `b06-human-or-agent`.
2. Framework preset: Other. Build command: none. Output directory: default. (If the repo is the whole project rather than `site/`,
   set Root Directory = `site`.)
3. Deploy. The URL is `https://<project-name>.vercel.app`.

Option B, CLI from the folder (no GitHub needed):
```bash
npx vercel            # first run: log in, link a new project, creates a preview deployment
npx vercel --prod     # production deployment
```

## 4. Live chatbot (optional)
1. Vercel → Project → Settings → Environment Variables → add `ANTHROPIC_API_KEY` (Production). Set a spending limit on the key
   in the Anthropic console.
2. In `assets/chat.js` set `const CHAT_ENDPOINT = "/api/chat";`, then:
```bash
git commit -am "Turn on live chatbot" && git push
```
3. After grading, set it back to `""` and push.

## 5. Pre-share checks (from the guide), on the live URL
1. Private / incognito window: nobody is asked to sign in. (With Tableau Cloud URLs, the Tableau frame will ask; the rest must load.)
2. Phone: tabs, scaled dashboard, calculator and chat button all usable.
3. No names, emails or row-level personal data anywhere public.
4. Ask the chatbot three visitor questions ("Which setup is cheapest per ticket?", "Does the framework matter?",
   "When is a pricier model worth it?") and check the answers against the notebook.
