ALTER TABLE public.games
  ADD COLUMN IF NOT EXISTS match_details jsonb
  CHECK (jsonb_typeof(match_details) = 'object');
