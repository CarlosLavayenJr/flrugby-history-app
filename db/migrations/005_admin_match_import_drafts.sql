BEGIN;

CREATE TABLE IF NOT EXISTS public.match_import_drafts (
  id uuid PRIMARY KEY,
  account_id text NOT NULL CHECK (account_id ~ '^[1-9][0-9]*$'),
  source text NOT NULL CHECK (source ~ '^[a-z0-9][a-z0-9.-]{0,63}$'),
  contents text,
  report jsonb NOT NULL,
  receipt jsonb,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours'),
  CHECK ((contents IS NULL) = (receipt IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS match_import_drafts_expiry ON public.match_import_drafts (expires_at);

COMMIT;
