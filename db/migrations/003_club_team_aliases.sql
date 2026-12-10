BEGIN;

CREATE TABLE IF NOT EXISTS public.club_team_aliases (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  team_key text NOT NULL CHECK (team_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND team_key <> 'bye'),
  club_slug text CHECK (club_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND club_slug <> team_key),
  program text CHECK (program IN ('men', 'women', 'youth')),
  assigned_by text NOT NULL CHECK (assigned_by ~ '^[1-9][0-9]*$'),
  assigned_at timestamptz NOT NULL DEFAULT now(),
  revoked_by text CHECK (revoked_by ~ '^[1-9][0-9]*$'),
  revoked_at timestamptz,
  CHECK ((revoked_at IS NULL) = (revoked_by IS NULL)),
  CHECK ((club_slug IS NULL) = (program IS NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS club_team_aliases_active_key
  ON public.club_team_aliases (team_key) WHERE revoked_at IS NULL;

COMMIT;
