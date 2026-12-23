# Which RAG Design Can You Trust? Benchmarking Retrieval on 10-K Filings

**When an analyst asks an AI assistant a question about a 10-K, which retrieval-augmented generation (RAG) design gets the number right, and how do you know the test itself is right?**

---

## Objective

A confident wrong number in a client deck is worse than no answer. We benchmarked 6 RAG designs on analyst questions about the **Visa FY2026, Mastercard 2025 and American Express 2025 10-K filings**, then audited the benchmark itself: the answer key and the LLM judge.

- **Designs:** 2 chunking methods (fixed ~800 tokens vs. structure-aware by 10-K heading) × 3 retrieval methods (vector, hybrid vector + keyword, hybrid + LLM rerank)
- **Golden dataset:** 30 hard questions covering lookups, prior-year figures, arithmetic, three-company comparisons and tempting traps
- **Stack:** n8n, Neon Postgres (pgvector + full-text search), Vertex AI (text-embedding-005 for embeddings; Gemini 3.8 Flash to answer, rerank and judge)

## Key results

| Design | Accuracy (95% range) | Avg. latency | Cost per 1,000 questions |
|---|---|---|---|
| **Fixed chunks + vector** | **93%** (79–98%) | 10.6 s | \$6.99 |
| Fixed chunks + hybrid | 90% (74–97%) | 13.5 s | \$7.12 |
| Fixed chunks + hybrid + rerank | 90% (74–97%) | 19.2 s | \$17.66 |
| Structure-aware + hybrid + rerank | 87% (70–95%) | 11.9 s | \$17.24 |
| Structure-aware + hybrid | 77% (59–88%) | 7.8 s | \$5.51 |
| Structure-aware + vector | 73% (56–86%) | 6.3 s | \$5.37 |

- **The simplest design scored highest.** With fixed chunks, reranking cost about 2.5× more and did not improve accuracy.
- **No design stated a wrong figure.** Across 630 answers (pilot and golden sets), every miss was an "I don't know".
- **Three-company comparisons are the weak spot.** Structure-aware chunking without reranking got at most 1 of 6 right.
- **The judge is strict but safe.** It agreed with our audited key on 176 of 180 answers. All 4 disagreements were correct answers it failed; it never passed a wrong one.

![Pass or miss for every question and design](charts/v2_heatmap.png)

![Accuracy on the pilot set and the golden dataset](charts/pilot_vs_golden.png)

## Repository contents

```
.
├── README.md
├── golden_dataset.csv                                  # 30 questions with expected answers and sources
├── BA_808_Group_10_RAG_benchmark_all_workflows.json    # n8n: ingest, benchmark, SQL helper, judge validation
├── database_setup/                                     # SQL: tables, indexes, golden dataset load
├── results_evidence/                                   # v2_* = golden dataset; the rest = pilot set
└── charts/                                             # v2_heatmap and pilot_vs_golden; frontier and comparison = pilot set only
```

## How to run

1. **Create the tables:** run the `CREATE` statements in `database_setup/neon_hybrid_rag.sql` in Neon. The queries below them are for reference.
2. **Import the workflow:** load `BA_808_Group_10_RAG_benchmark_all_workflows.json` into n8n.
3. **Add your own settings:** select your Google service account and Postgres credentials on the nodes. Replace `your-gcp-project-id` in the three Config nodes and `your_email@example.com` in the PDF download node.
4. **Ingest:** run section ① once per filing.
5. **Benchmark:** run section ②, then use section ③ to query the results.
6. **Validate the judge:** run `database_setup/load_golden_v2_into_neon.sql`, then section ④ twice (pass 1, then pass 2).

## Limitations

- With 30 questions, the ranges overlap, so the top designs are not clearly separated.
- Each design ran once on the golden dataset. The pilot set (25 easier questions) ran three times.
- Gemini 3.8 Flash both answers and judges, which is why we audited the judge.
- Accuracy is after correcting answer-key and judge errors. Raw judge scores are in `results_evidence/v2_summary_by_config.csv`.

## Data

Public 10-K filings from Visa, Mastercard and American Express. The workflow downloads them from the links in its Config node.

## Team

BA808 GenAI for Business Analytics, Boston University Questrom School of Business, Group 10.

- Aashna Soni
- Elizabeth Lukina
- Ingrid Felix Goncalves
- Juan Duque

## GenAI disclosure

Claude (Anthropic) helped build the n8n workflows, charts and documentation. Gemini 3.8 Flash is part of the system being tested.
