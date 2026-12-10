# Human or Agent? A Data-Driven ROI Tool for AI Customer Support

**When does an AI support agent cost less than a human team, and which model and framework should you pick?**

- **Website (Vercel):** [b06-human-or-agent.vercel.app](https://b06-human-or-agent.vercel.app)
- **Tableau Public dashboard:** [Page 1: The decision](https://public.tableau.com/views/B06HumanorAgent/P1Thedecision_1) · [Page 2: Is a pricier model worth it?](https://public.tableau.com/views/B06HumanorAgent/P2Isapriciermodelworthit_1)

---

## Objective

AI vendors sell support agents with ROI claims that ignore what happens when the agent fails: a person still has to handle the ticket. We measured cost the way a business pays it, **cost per ticket = AI cost + (1 − resolution rate) × human cost**, on 4,649 recorded agent attempts at simulated airline, retail and telecom tickets (5 language models × 4 agent frameworks), using SQL in BigQuery.

**Key results**
- Agents resolve **60.5%** of tickets, and at \$8.01 per human contact all 18 setups are cheaper than an all-human team.
- The cheapest setup, DeepSeek-V3.2 on smolagents_code, costs **\$1.95 per ticket (a 75.7% saving)**.
- Resolution rate drives cost far more than token price, and the framework matters as much as the model.
- 12 of 31 model switches show no gain beyond the margin of error, so a pricier model is often not worth it.

## Repository contents

```
.
├── README.md
├── B06-Human-Or-Agent-AI-Support-ROI.ipynb   # Final notebook: cleaning, 17 questions in SQL, conclusions
├── images/                                  # ERD, dashboard and website screenshots
└── vercel-site/                             # Website source (static HTML/CSS/JS, deployed on Vercel)
```

## How to use

- **Explore the results:** open the website or the Tableau Public dashboard above. Enter your own human cost per ticket to see which setup wins for you.
- **Run the notebook:** open it in Google Colab and choose **Runtime → Run all**. It queries the BigQuery dataset `ba-777-team06.llm_agent_traces`, so you need access to that project (or load the source data into your own). The human cost H is set in the Setup cell.
- **Run the website locally:** serve the `vercel-site/` folder with any static server, for example `npx serve vercel-site`. See `vercel-site/README.md` for deployment notes.

## Screenshots

**Dashboard, Page 1: Is an AI support agent cheaper than a human team, and which setup to pick?**
![Tableau dashboard page 1](images/dashboard-1.png)

**Dashboard, Page 2: Is it worth paying for a pricier AI model?**
![Tableau dashboard page 2](images/dashboard-2.png)

**Website**
![Vercel website](images/site-home.png)

## Data

Exgentic *Agent LLM Traces v2* ([Hugging Face](https://huggingface.co/datasets/Exgentic/agent-llm-traces-v2)), Sierra Research [τ²-bench](https://github.com/sierra-research/tau2-bench) (MIT License), Gartner (2019) and U.S. BLS human-cost figures, and provider token-price pages. Full sources and references are in the notebook.

## Team

BA777, Boston University Questrom School of Business, Cohort B, Team 6 (B06).

- Aashna Soni
- Gauri Nandihalli
- Idan Miller
- Jason Pham
- YC Hsu

## GenAI disclosure

The website was built with Claude (Anthropic); its prompts are in `vercel-site/PROMPTS.md`. How AI was used in the analysis is disclosed at the end of the notebook.
