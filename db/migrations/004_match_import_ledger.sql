BEGIN;

CREATE TABLE IF NOT EXISTS public.match_import_batches (
  source text NOT NULL,
  input_sha256 text NOT NULL CHECK (input_sha256 ~ '^[0-9a-f]{64}$'),
  approved_report jsonb NOT NULL,
  receipt jsonb NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (source, input_sha256)
);

CREATE TABLE IF NOT EXISTS public.match_import_sources (
  source text NOT NULL,
  source_match_id text NOT NULL,
  archive_match_id integer NOT NULL CHECK (archive_match_id <> 0),
  fixture_key text NOT NULL,
  input_sha256 text NOT NULL,
  PRIMARY KEY (source, source_match_id),
  FOREIGN KEY (source, input_sha256) REFERENCES public.match_import_batches (source, input_sha256)
);

COMMIT;
