-- Neon Postgres schema for RAG benchmark: vector + keyword (hybrid) retrieval
-- Embedding dim 768 = Vertex AI text-embedding-005 / gemini-embedding-001 (outputDimensionality=768)

CREATE EXTENSION IF NOT EXISTS vector;

-- One table for all configs; `strategy` tells chunking runs apart (fixed / semantic / parent)
CREATE TABLE IF NOT EXISTS rag_chunks (
  id           BIGSERIAL PRIMARY KEY,
  strategy     TEXT NOT NULL,          -- 'fixed_800_100' | 'semantic' | 'parent_child'
  company      TEXT NOT NULL,          -- 'Visa' | 'Mastercard' | 'American Express'
  doc_name     TEXT NOT NULL,          -- e.g. 'visa_10k_fy2026.pdf'
  chunk_index  INT  NOT NULL,
  content      TEXT NOT NULL,
  parent_text  TEXT,                   -- only for parent_child strategy
  embedding    vector(768),
  tsv          tsvector GENERATED ALWAYS AS (to_tsvector('english', content)) STORED
);

CREATE INDEX IF NOT EXISTS rag_chunks_hnsw ON rag_chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS rag_chunks_tsv  ON rag_chunks USING gin (tsv);
CREATE INDEX IF NOT EXISTS rag_chunks_strategy ON rag_chunks (strategy);

-- Results log: one row per (run, config, question)
CREATE TABLE IF NOT EXISTS rag_eval_runs (
  run_id        TEXT,
  config        TEXT,       -- e.g. 'semantic+hybrid+rerank'
  question_id   TEXT,
  answer        TEXT,
  retrieved_ids BIGINT[],
  judge_score   NUMERIC,    -- 0/1 or 1-5
  judge_reason  TEXT,
  latency_ms    INT,
  input_tokens  INT,
  output_tokens INT,
  created_at    TIMESTAMPTZ DEFAULT now()
);

-- ===== Config A: vector only =====
-- n8n Postgres node, query params: $1 = '[..768 floats..]', $2 = strategy, $3 = k
SELECT id, content, 1 - (embedding <=> $1::vector) AS score
FROM rag_chunks
WHERE strategy = $2
ORDER BY embedding <=> $1::vector
LIMIT $3;

-- ===== Config B: hybrid (vector + full-text) fused with Reciprocal Rank Fusion =====
-- $1 = query embedding, $2 = strategy, $3 = final k, $4 = raw question text
WITH vec AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY embedding <=> $1::vector) AS r
  FROM rag_chunks WHERE strategy = $2
  ORDER BY embedding <=> $1::vector LIMIT 40
),
kw AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY ts_rank_cd(tsv, q) DESC) AS r
  FROM rag_chunks, websearch_to_tsquery('english', $4) q
  WHERE strategy = $2 AND tsv @@ q
  ORDER BY ts_rank_cd(tsv, q) DESC LIMIT 40
)
SELECT c.id, c.content,
       COALESCE(1.0/(60+vec.r),0) + COALESCE(1.0/(60+kw.r),0) AS rrf_score
FROM rag_chunks c
LEFT JOIN vec ON vec.id = c.id
LEFT JOIN kw  ON kw.id  = c.id
WHERE vec.id IS NOT NULL OR kw.id IS NOT NULL
ORDER BY rrf_score DESC
LIMIT $3;

-- ===== Config C: hybrid + rerank =====
-- Run Config B with $3 = 20, send the 20 chunks to a reranker (Cohere /v2/rerank or
-- Vertex AI Ranking API) via an HTTP Request node, keep the top 5.
