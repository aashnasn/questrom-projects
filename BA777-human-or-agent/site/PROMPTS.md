# Prompts used to build the front end (AI-built badge)

Front end: [https\://b06-human-or-agent.vercel.app](https://b06-human-or-agent.vercel.app). Built with Claude (Anthropic). This file lists the prompts about the website, in order, quoted as typed (light typo fixes) or summarised where marked. Inputs given to Claude: our project notebook, the Tableau dashboard, and the template link our professor shared. The full prompt log for all AI work is in `PROMPTS.md`.

## 1\. Build the website (Dec 2–4)

> "This is a link my professor shared to build the dashboard and vercel frontend. [https\://ba777-dashboards.vercel.app/\#overview](https://ba777-dashboards.vercel.app/#overview)"

Sent with the project notebook attached, and later the Tableau Cloud links:

> "[https\://us-east-1.online.tableau.com/t/msbafall2026/views/B06HumanorAgent/P1Thedecision](https://us-east-1.online.tableau.com/t/msbafall2026/views/B06HumanorAgent/P1Thedecision) [https\://us-east-1.online.tableau.com/t/msbafall2026/views/B06HumanorAgent/P2Isapriciermodelworthit](https://us-east-1.online.tableau.com/t/msbafall2026/views/B06HumanorAgent/P2Isapriciermodelworthit) — Here you go"

Result: a static site (HTML, CSS and vanilla JavaScript, no build step) on Vercel, with a cost-per-ticket calculator, a setup comparison chart and table, an upgrade checker, the embedded dashboard, an FAQ and an offline chatbot. All numbers come from `assets/data.json`, exported from our BigQuery tables.

## 2\. Make it interactive (Dec 5\)

> "Hey, can you make website dashboard more interactive? Something on the lines of the insights changing, when I click anywhere, the chatbot answering questions … I want it to be more interactive and I want it to be able to speak to the user."

Result: an insight card that updates when the viewer clicks a chart bar, table row or dashboard mark; a short guided tour; a chatbot that answers questions from `data.json` and never invents numbers; read-aloud and a mic button (`assets/insights.js`, `assets/answer.js`, `assets/voice.js`, `assets/core.js`).

## 3\. Match the colour scheme to the Tableau dashboard (Dec 8\)

> "Please fix the colors on the front end and make it cohesive with the Tableau colour scheme."

Result: the site's palette in `assets/style.css` now uses the dashboard's colours: navy for AI cost (\#1F4E8C), light blue for the human fallback (\#A9BFDF), dark-navy text and red (\#C0392B) for warnings.

## 4\. Switch the embed to Tableau Public (Dec 9\)

Summary: our professor asked for the dashboard on the website to open for anyone without signing in, which Tableau Cloud cannot do.

> "Hey, the professor now want Tableau Public dashboard on the website and not Tableau cloud. Can you publish a public version please."

Result: a Tableau Public copy of the workbook (same pages and numbers, data saved as extracts) published to the team's Tableau Public profile; `assets/tableau.js` points the embed at the Public views, so the dashboard loads with no sign-in.

## 5\. Final cosmetic changes (Dec 9\)

> "Make the website headline more descriptive. Rather than the insight from the dashboard, name it as Human vs AI ROI dashboard or something."

> "Please remove all centre · from every version of the Tableau dashboard. Use \| instead or change font sizes when it's in chart headlines."

> "Reduce the size of text after \| in chart headlines please. Otherwise the headline is taking too much space."

Result: page title and hero headline "Human vs. AI Customer Support: ROI Dashboard"; dashboard tab labels "P1 \| The decision" and "P2 \| Is a pricier model worth it?"; the embed updated to the renamed Tableau Public views.