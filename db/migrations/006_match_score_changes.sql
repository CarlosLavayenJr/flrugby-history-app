CREATE TABLE IF NOT EXISTS public.match_score_changes (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  game_id integer NOT NULL REFERENCES public.games (id),
  previous_home_score integer,
  previous_away_score integer,
  home_score integer NOT NULL CHECK (home_score >= 0),
  away_score integer NOT NULL CHECK (away_score >= 0),
  changed_by text NOT NULL CHECK (changed_by ~ '^[1-9][0-9]*$'),
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 1 AND 400),
  changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS match_score_changes_game_id ON public.match_score_changes (game_id, id DESC);
