BEGIN;

CREATE TABLE IF NOT EXISTS public.club_display_names (
  slug text PRIMARY KEY CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 100),
  revision integer NOT NULL CHECK (revision > 0)
);

CREATE TABLE IF NOT EXISTS public.club_display_name_changes (
  slug text NOT NULL REFERENCES public.club_display_names (slug),
  revision integer NOT NULL CHECK (revision > 0),
  previous_name text NOT NULL,
  display_name text NOT NULL,
  github_account_id text NOT NULL CHECK (github_account_id ~ '^[1-9][0-9]*$'),
  changed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (slug, revision)
);

COMMIT;
