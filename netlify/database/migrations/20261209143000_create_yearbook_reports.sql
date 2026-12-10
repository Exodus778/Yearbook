CREATE TABLE IF NOT EXISTS reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stats JSONB NOT NULL,
  story JSONB,
  ai_generated BOOLEAN NOT NULL DEFAULT FALSE,
  public_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  delete_token_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS reports_created_at_idx ON reports (created_at DESC);

-- Deliberately stores only coarse, non-identifying aggregate highlights, and only after explicit opt-in.
CREATE TABLE IF NOT EXISTS public_highlights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID NOT NULL UNIQUE REFERENCES reports(id) ON DELETE CASCADE,
  revenue_band TEXT NOT NULL,
  order_count_band TEXT NOT NULL,
  personality TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS public_highlights_created_at_idx ON public_highlights (created_at DESC);

-- Small global daily cap to protect the Free-plan inference budget. Atomic upsert is safe across function instances.
CREATE TABLE IF NOT EXISTS ai_generation_limits (
  day DATE PRIMARY KEY,
  generation_count INTEGER NOT NULL DEFAULT 0 CHECK (generation_count >= 0)
);
