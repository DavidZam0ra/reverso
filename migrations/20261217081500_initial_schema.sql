-- Initial schema (docs/modelo-datos.md, docs/adr/0001-acceso-datos-rls.md).
--
-- public:  tables served by the Data API. Anyone signed in can call it directly, so grants, RLS
--          and checks here are the last barrier, not the validation in the app.
-- private: helpers and internal tables. Never served by the Data API.

create schema private;

-- ---------------------------------------------------------------------------
-- Identity, teams and plans
-- ---------------------------------------------------------------------------

create table public.profiles (
  user_id      text primary key default auth.uid() references auth."user"(id) on delete cascade,
  display_name text check (char_length(display_name) between 1 and 80),
  locale       text not null default 'es' check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  timezone     text not null default 'Europe/Madrid' check (char_length(timezone) between 1 and 64),
  units        text not null default 'metric' check (units in ('metric')),
  hr_max       smallint check (hr_max between 60 and 250),
  hr_rest      smallint check (hr_rest between 20 and 150),
  edited_at    timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
comment on column public.profiles.edited_at is
  'When the user made the edit on the device. Offline sync: the latest edit wins.';

create table public.plans (
  id                        uuid primary key default gen_random_uuid(),
  code                      text not null unique check (code ~ '^[a-z][a-z0-9_]{1,30}$'),
  name                      text not null,
  ai_monthly_quota_tokens   bigint not null check (ai_monthly_quota_tokens >= 0),
  ai_monthly_quota_requests integer not null check (ai_monthly_quota_requests >= 0),
  features                  jsonb not null default '{}',
  active                    boolean not null default true,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

-- Teams: schema only, without UI or logic until they are needed.
create table public.organizations (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(name) between 1 and 120),
  kind          text not null check (kind in ('team', 'club', 'coaching')),
  owner_user_id text not null references auth."user"(id) on delete cascade,
  plan_id       uuid references public.plans(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index organizations_owner_idx on public.organizations (owner_user_id);
create index organizations_plan_idx on public.organizations (plan_id);

create table public.memberships (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organizations(id) on delete cascade,
  user_id     text not null references auth."user"(id) on delete cascade,
  role        text not null check (role in ('owner', 'coach', 'athlete')),
  shares_data boolean not null default false,
  status      text not null default 'invited' check (status in ('invited', 'active', 'left')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (org_id, user_id, role)
);
create index memberships_user_idx on public.memberships (user_id);

-- Two nullable owners instead of subject_type + subject_id, so deleting an account cascades.
create table public.subscriptions (
  id                   uuid primary key default gen_random_uuid(),
  user_id              text unique references auth."user"(id) on delete cascade,
  org_id               uuid unique references public.organizations(id) on delete cascade,
  plan_id              uuid not null references public.plans(id),
  status               text not null default 'active' check (status in ('active', 'past_due', 'canceled')),
  current_period_start timestamptz not null default now(),
  current_period_end   timestamptz,
  provider             text,
  provider_ref         text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  check (num_nonnulls(user_id, org_id) = 1)
);
create index subscriptions_plan_idx on public.subscriptions (plan_id);

create table public.consents (
  id          uuid primary key default gen_random_uuid(),
  user_id     text not null default auth.uid() references auth."user"(id) on delete cascade,
  kind        text not null check (kind in ('privacy_policy', 'health_data', 'marketing')),
  version     text not null check (char_length(version) between 1 and 40),
  accepted_at timestamptz not null default now(),
  revoked_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, kind, version)
);

-- ---------------------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------------------

create table public.sports (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null check (slug ~ '^[a-z0-9]+(_[a-z0-9]+)*$' and char_length(slug) <= 60),
  name_es       text not null check (char_length(name_es) between 1 and 80),
  name_en       text check (char_length(name_en) between 1 and 80),
  icon          text check (char_length(icon) <= 40),
  family        text not null check (family in ('running', 'water', 'cycling', 'strength', 'combat',
                                                'racket', 'team', 'mind_body', 'mountain', 'other')),
  color         text check (color ~ '^#[0-9A-Fa-f]{6}$'),
  template      text not null check (template in ('endurance', 'strength', 'blocks', 'basic')),
  fit_sport     text check (char_length(fit_sport) <= 60),
  fit_sub_sport text check (char_length(fit_sub_sport) <= 60),
  load_factor   numeric(4, 2) not null default 1.0 check (load_factor between 0 and 5),
  extra_fields  jsonb not null default '[]'
                check (jsonb_typeof(extra_fields) = 'array' and octet_length(extra_fields::text) <= 4096),
  owner_user_id text references auth."user"(id) on delete cascade,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
comment on column public.sports.owner_user_id is 'Null for the sports of the system; the user for a custom sport.';
create unique index sports_system_slug_key on public.sports (slug) where owner_user_id is null;
create unique index sports_owner_slug_key on public.sports (owner_user_id, slug) where owner_user_id is not null;

create table public.user_sports (
  user_id        text not null default auth.uid() references auth."user"(id) on delete cascade,
  sport_id       uuid not null references public.sports(id) on delete cascade,
  is_primary     boolean not null default false,
  color_override text check (color_override ~ '^#[0-9A-Fa-f]{6}$'),
  edited_at      timestamptz not null default now(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  primary key (user_id, sport_id)
);
create index user_sports_sport_idx on public.user_sports (sport_id);

create table public.strength_exercises (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null check (slug ~ '^[a-z0-9]+(_[a-z0-9]+)*$' and char_length(slug) <= 60),
  name_es       text not null check (char_length(name_es) between 1 and 80),
  name_en       text check (char_length(name_en) between 1 and 80),
  muscle_group  text check (char_length(muscle_group) <= 40),
  owner_user_id text references auth."user"(id) on delete cascade,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create unique index strength_exercises_system_slug_key on public.strength_exercises (slug) where owner_user_id is null;
create unique index strength_exercises_owner_slug_key
  on public.strength_exercises (owner_user_id, slug) where owner_user_id is not null;

-- ---------------------------------------------------------------------------
-- Goals, plan and reality
--
-- unique (id, athlete_id) lets the links between these tables carry the athlete, so a record can
-- never point to the record of someone else.
-- ---------------------------------------------------------------------------

create table public.goals (
  id                   uuid primary key default gen_random_uuid(),
  athlete_id           text not null default auth.uid() references auth."user"(id) on delete cascade,
  sport_id             uuid not null references public.sports(id),
  name                 text not null check (char_length(name) between 1 and 120),
  event_date           date not null check (event_date between '1970-01-01' and '2100-12-31'),
  start_date           date not null check (start_date between '1970-01-01' and '2100-12-31'),
  distance_m           numeric(10, 2) check (distance_m between 0 and 2000000),
  target_time_s        numeric(10, 2) check (target_time_s between 0 and 604800),
  target_pace_s_per_km numeric(8, 2) check (target_pace_s_per_km between 0 and 36000),
  priority             text not null default 'secondary' check (priority in ('main', 'secondary')),
  status               text not null default 'active' check (status in ('active', 'achieved', 'missed', 'archived')),
  result_time_s        numeric(10, 2) check (result_time_s between 0 and 604800),
  deleted_at           timestamptz,
  edited_at            timestamptz not null default now(),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (id, athlete_id),
  check (start_date <= event_date)
);
create index goals_athlete_idx on public.goals (athlete_id, event_date) where deleted_at is null;
create index goals_sport_idx on public.goals (sport_id);

create table public.planned_sessions (
  id                      uuid primary key default gen_random_uuid(),
  athlete_id              text not null default auth.uid() references auth."user"(id) on delete cascade,
  local_date              date not null check (local_date between '1970-01-01' and '2100-12-31'),
  position                smallint not null default 0 check (position between 0 and 100),
  sport_id                uuid not null references public.sports(id),
  subtype                 text check (char_length(subtype) <= 40),
  title                   text check (char_length(title) <= 120),
  structure               jsonb check (octet_length(structure::text) <= 32768),
  target_duration_s       integer check (target_duration_s between 0 and 604800),
  target_distance_m       numeric(10, 2) check (target_distance_m between 0 and 2000000),
  target_pace_s_per_km    numeric(8, 2) check (target_pace_s_per_km between 0 and 36000),
  target_intensity        text check (char_length(target_intensity) <= 40),
  notes                   text check (char_length(notes) <= 2000),
  goal_id                 uuid,
  source                  text not null default 'manual' check (source in ('manual', 'ai_suggestion', 'coach', 'template')),
  created_by_user_id      text default auth.uid() references auth."user"(id) on delete set null,
  outcome_override        text check (outcome_override in ('done', 'partial', 'modified', 'missed')),
  outcome_reason          text check (char_length(outcome_reason) <= 500),
  outcome_reason_category text check (outcome_reason_category in ('work', 'tired', 'health', 'weather', 'social', 'other')),
  deleted_at              timestamptz,
  edited_at               timestamptz not null default now(),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  unique (id, athlete_id),
  foreign key (goal_id, athlete_id) references public.goals (id, athlete_id) on delete set null (goal_id)
);
comment on column public.planned_sessions.outcome_reason is 'Why it was missed or done only in part. Optional.';
create index planned_sessions_calendar_idx on public.planned_sessions (athlete_id, local_date) where deleted_at is null;
create index planned_sessions_goal_idx on public.planned_sessions (goal_id, athlete_id);
create index planned_sessions_sport_idx on public.planned_sessions (sport_id);
create index planned_sessions_created_by_idx on public.planned_sessions (created_by_user_id);

create table public.raw_imports (
  id           uuid primary key default gen_random_uuid(),
  user_id      text not null default auth.uid() references auth."user"(id) on delete cascade,
  provider     text not null check (provider in ('garmin', 'huawei', 'apple', 'file')),
  external_id  text check (char_length(external_id) <= 200),
  kind         text not null check (kind in ('fit', 'gpx', 'tcx', 'json')),
  payload      jsonb,
  file_key     text,
  received_at  timestamptz not null default now(),
  processed_at timestamptz,
  error        text check (char_length(error) <= 500),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, provider, external_id)
);

-- Several activities can share a planned session: a watch may split one workout in two.
create table public.activities (
  id                 uuid primary key default gen_random_uuid(),
  athlete_id         text not null default auth.uid() references auth."user"(id) on delete cascade,
  planned_session_id uuid,
  sport_id           uuid not null references public.sports(id),
  subtype            text check (char_length(subtype) <= 40),
  title              text check (char_length(title) <= 120),
  started_at         timestamptz,
  local_date         date not null check (local_date between '1970-01-01' and '2100-12-31'),
  timezone           text not null default 'Europe/Madrid' check (char_length(timezone) between 1 and 64),
  duration_s         integer check (duration_s between 0 and 604800),
  moving_time_s      integer check (moving_time_s between 0 and 604800),
  distance_m         numeric(10, 2) check (distance_m between 0 and 2000000),
  elevation_gain_m   numeric(8, 2) check (elevation_gain_m between 0 and 50000),
  avg_hr             smallint check (avg_hr between 20 and 260),
  max_hr             smallint check (max_hr between 20 and 260),
  rpe                smallint check (rpe between 1 and 10),
  feeling            smallint check (feeling between 1 and 10),
  load               numeric(10, 2) check (load >= 0),
  notes              text check (char_length(notes) <= 2000),
  extra              jsonb check (octet_length(extra::text) <= 8192),
  source             text not null default 'manual'
                     check (source in ('manual', 'voice', 'text', 'fit_upload', 'garmin', 'huawei', 'apple')),
  external_id        text check (char_length(external_id) <= 200),
  raw_import_id      uuid,
  is_pr              boolean not null default false,
  deleted_at         timestamptz,
  edited_at          timestamptz not null default now(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (id, athlete_id),
  unique (athlete_id, source, external_id),
  foreign key (planned_session_id, athlete_id)
    references public.planned_sessions (id, athlete_id) on delete set null (planned_session_id),
  foreign key (raw_import_id, athlete_id)
    references public.raw_imports (id, user_id) on delete set null (raw_import_id)
);
create index activities_calendar_idx on public.activities (athlete_id, local_date) where deleted_at is null;
create index activities_planned_session_idx on public.activities (planned_session_id, athlete_id);
create index activities_raw_import_idx on public.activities (raw_import_id, athlete_id);
create index activities_sport_idx on public.activities (sport_id);

create table public.activity_blocks (
  id                   uuid primary key default gen_random_uuid(),
  activity_id          uuid not null references public.activities(id) on delete cascade,
  position             smallint not null check (position between 0 and 500),
  kind                 text not null default 'main' check (kind in ('warmup', 'main', 'cooldown', 'custom')),
  label                text check (char_length(label) <= 120),
  target_reps          smallint check (target_reps between 0 and 1000),
  target_distance_m    numeric(10, 2) check (target_distance_m between 0 and 2000000),
  target_duration_s    numeric(10, 2) check (target_duration_s between 0 and 604800),
  target_pace_s_per_km numeric(8, 2) check (target_pace_s_per_km between 0 and 36000),
  equipment            text[] check (cardinality(equipment) <= 10 and octet_length(equipment::text) <= 500),
  rest_s               integer check (rest_s between 0 and 86400),
  intensity            text check (char_length(intensity) <= 40),
  notes                text check (char_length(notes) <= 2000),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index activity_blocks_activity_idx on public.activity_blocks (activity_id, position);

create table public.activity_reps (
  id         uuid primary key default gen_random_uuid(),
  block_id   uuid not null references public.activity_blocks(id) on delete cascade,
  position   smallint not null check (position between 0 and 1000),
  distance_m numeric(10, 2) check (distance_m between 0 and 2000000),
  duration_s numeric(10, 2) check (duration_s between 0 and 604800),
  avg_hr     smallint check (avg_hr between 20 and 260),
  max_hr     smallint check (max_hr between 20 and 260),
  notes      text check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index activity_reps_block_idx on public.activity_reps (block_id, position);

create table public.strength_sets (
  id          uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities(id) on delete cascade,
  exercise_id uuid not null references public.strength_exercises(id),
  position    smallint not null check (position between 0 and 500),
  set_index   smallint not null check (set_index between 0 and 100),
  reps        smallint check (reps between 0 and 10000),
  weight_kg   numeric(6, 2) check (weight_kg between 0 and 2000),
  duration_s  numeric(8, 2) check (duration_s between 0 and 86400),
  rpe         numeric(3, 1) check (rpe between 1 and 10),
  notes       text check (char_length(notes) <= 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index strength_sets_activity_idx on public.strength_sets (activity_id, position, set_index);
create index strength_sets_exercise_idx on public.strength_sets (exercise_id);

create table public.goal_milestones (
  id          uuid primary key default gen_random_uuid(),
  goal_id     uuid not null references public.goals(id) on delete cascade,
  due_date    date check (due_date between '1970-01-01' and '2100-12-31'),
  description text not null check (char_length(description) between 1 and 300),
  criteria    jsonb check (octet_length(criteria::text) <= 4096),
  achieved_at timestamptz,
  activity_id uuid references public.activities(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index goal_milestones_goal_idx on public.goal_milestones (goal_id);
create index goal_milestones_activity_idx on public.goal_milestones (activity_id);

create table public.calendar_periods (
  id         uuid primary key default gen_random_uuid(),
  athlete_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  start_date date not null check (start_date between '1970-01-01' and '2100-12-31'),
  end_date   date not null check (end_date between '1970-01-01' and '2100-12-31'),
  kind       text not null check (kind in ('vacation', 'travel', 'unavailable', 'other')),
  label      text check (char_length(label) <= 80),
  notes      text check (char_length(notes) <= 2000),
  deleted_at timestamptz,
  edited_at  timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (start_date <= end_date)
);
create index calendar_periods_athlete_idx on public.calendar_periods (athlete_id, start_date) where deleted_at is null;

create table public.rest_rules (
  id         uuid primary key default gen_random_uuid(),
  athlete_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  weekdays   smallint[] not null
             check (cardinality(weekdays) between 1 and 7 and weekdays <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]),
  kind       text not null default 'rest' check (kind in ('rest', 'recovery')),
  valid_from date not null check (valid_from between '1970-01-01' and '2100-12-31'),
  valid_to   date check (valid_to between '1970-01-01' and '2100-12-31'),
  deleted_at timestamptz,
  edited_at  timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (valid_to is null or valid_from <= valid_to)
);
comment on column public.rest_rules.weekdays is '1 = Monday … 7 = Sunday.';
create index rest_rules_athlete_idx on public.rest_rules (athlete_id) where deleted_at is null;

-- ---------------------------------------------------------------------------
-- Capture and AI
-- ---------------------------------------------------------------------------

create table public.capture_entries (
  id                 uuid primary key default gen_random_uuid(),
  user_id            text not null default auth.uid() references auth."user"(id) on delete cascade,
  input              text not null check (input in ('voice', 'text')),
  transcript         text check (char_length(transcript) <= 10000),
  parsed             jsonb check (octet_length(parsed::text) <= 65536),
  status             text not null default 'pending'
                     check (status in ('pending', 'processing', 'failed', 'confirmed', 'discarded')),
  error              text check (char_length(error) <= 500),
  local_date         date not null check (local_date between '1970-01-01' and '2100-12-31'),
  timezone           text not null default 'Europe/Madrid' check (char_length(timezone) between 1 and 64),
  activity_id        uuid,
  planned_session_id uuid,
  edited_at          timestamptz not null default now(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  foreign key (activity_id, user_id)
    references public.activities (id, athlete_id) on delete set null (activity_id),
  foreign key (planned_session_id, user_id)
    references public.planned_sessions (id, athlete_id) on delete set null (planned_session_id)
);
comment on table public.capture_entries is 'Voice or text notes. The audio is never stored.';
create index capture_entries_user_idx on public.capture_entries (user_id, created_at desc);
create index capture_entries_activity_idx on public.capture_entries (activity_id, user_id);
create index capture_entries_planned_session_idx on public.capture_entries (planned_session_id, user_id);

create table public.ai_conversations (
  id         uuid primary key default gen_random_uuid(),
  user_id    text not null default auth.uid() references auth."user"(id) on delete cascade,
  title      text check (char_length(title) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ai_conversations_user_idx on public.ai_conversations (user_id, created_at desc);

create table public.ai_messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role            text not null check (role in ('user', 'assistant', 'tool')),
  content         text not null check (char_length(content) <= 20000),
  tool_calls      jsonb,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index ai_messages_conversation_idx on public.ai_messages (conversation_id, created_at);

create table public.ai_suggestions (
  id                 uuid primary key default gen_random_uuid(),
  athlete_id         text not null references auth."user"(id) on delete cascade,
  kind               text not null check (kind in ('session', 'plan_change', 'goal')),
  payload            jsonb not null,
  status             text not null default 'proposed' check (status in ('proposed', 'accepted', 'rejected')),
  planned_session_id uuid,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  foreign key (planned_session_id, athlete_id)
    references public.planned_sessions (id, athlete_id) on delete set null (planned_session_id)
);
create index ai_suggestions_athlete_idx on public.ai_suggestions (athlete_id, created_at desc);
create index ai_suggestions_planned_session_idx on public.ai_suggestions (planned_session_id, athlete_id);

create table public.ai_usage (
  id            uuid primary key default gen_random_uuid(),
  user_id       text not null references auth."user"(id) on delete cascade,
  org_id        uuid references public.organizations(id) on delete set null,
  feature       text not null check (feature in ('parse', 'coach', 'report', 'transcribe')),
  provider      text not null,
  model         text not null,
  input_tokens  integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  audio_seconds numeric(8, 2) check (audio_seconds >= 0),
  cost_usd_est  numeric(12, 6) not null default 0 check (cost_usd_est >= 0),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index ai_usage_user_idx on public.ai_usage (user_id, created_at);
create index ai_usage_org_idx on public.ai_usage (org_id);

-- ---------------------------------------------------------------------------
-- Internal tables: backend jobs only
-- ---------------------------------------------------------------------------

create table private.integration_accounts (
  id                uuid primary key default gen_random_uuid(),
  user_id           text not null references auth."user"(id) on delete cascade,
  provider          text not null check (provider in ('garmin', 'huawei', 'apple')),
  external_user_id  text not null,
  access_token_enc  text,
  refresh_token_enc text,
  token_expires_at  timestamptz,
  scopes            text[] not null default '{}',
  status            text not null default 'active' check (status in ('active', 'revoked', 'error')),
  last_sync_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (user_id, provider),
  unique (provider, external_user_id)
);

create table private.rate_limits (
  key          text not null check (char_length(key) <= 200),
  window_start timestamptz not null,
  hits         integer not null default 1 check (hits > 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  primary key (key, window_start)
);
create index rate_limits_window_idx on private.rate_limits (window_start);

create table private.ai_budget (
  month      date primary key check (extract(day from month) = 1),
  limit_usd  numeric(12, 6) not null check (limit_usd >= 0),
  spent_usd  numeric(12, 6) not null default 0 check (spent_usd >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table private.ai_budget is 'Global AI spending cap per month. It survives deleted accounts.';

-- ---------------------------------------------------------------------------
-- Access helpers. security definer: they read tables the caller may not see, always for auth.uid().
-- ---------------------------------------------------------------------------

create function private.can_access_athlete(p_athlete_id text, p_mode text, p_table text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    p_athlete_id = auth.uid()
    or exists (
      -- Future: the coach of a team the athlete shares data with. Coaches only write the plan.
      select 1
      from public.memberships coach
      join public.memberships athlete on athlete.org_id = coach.org_id
      where coach.user_id = auth.uid() and coach.role in ('owner', 'coach') and coach.status = 'active'
        and athlete.user_id = p_athlete_id and athlete.role = 'athlete'
        and athlete.status = 'active' and athlete.shares_data
        and (p_mode = 'read' or (p_mode = 'write' and p_table = 'planned_sessions'))
    ),
    false)
$$;

create function private.can_access_activity(p_activity_id uuid, p_mode text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.activities a
    where a.id = p_activity_id and private.can_access_athlete(a.athlete_id, p_mode, 'activities'))
$$;

create function private.can_access_block(p_block_id uuid, p_mode text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.activity_blocks b
    where b.id = p_block_id and private.can_access_activity(b.activity_id, p_mode))
$$;

create function private.can_access_goal(p_goal_id uuid, p_mode text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.goals g
    where g.id = p_goal_id and private.can_access_athlete(g.athlete_id, p_mode, 'goals'))
$$;

-- A record can only use sports and exercises of the system or of its own athlete.
create function private.is_sport_available(p_sport_id uuid, p_athlete_id text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.sports s
    where s.id = p_sport_id and (s.owner_user_id is null or s.owner_user_id = p_athlete_id))
$$;

create function private.is_exercise_available(p_exercise_id uuid, p_activity_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.strength_exercises e
    join public.activities a on a.id = p_activity_id
    where e.id = p_exercise_id and (e.owner_user_id is null or e.owner_user_id = a.athlete_id))
$$;

create function private.is_milestone_activity(p_activity_id uuid, p_goal_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.activities a
    join public.goals g on g.athlete_id = a.athlete_id
    where a.id = p_activity_id and g.id = p_goal_id)
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end
$$;

do $$
declare
  target record;
begin
  for target in
    select n.nspname, c.relname
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private') and c.relkind = 'r'
  loop
    execute format(
      'create trigger set_updated_at before update on %I.%I for each row execute function private.set_updated_at()',
      target.nspname, target.relname);
  end loop;
end
$$;

-- Every account starts on the free plan. Users cannot write subscriptions themselves.
create function private.create_free_subscription() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.subscriptions (user_id, plan_id)
  select new.user_id, p.id from public.plans p where p.code = 'free'
  on conflict (user_id) do nothing;
  return new;
end
$$;

create trigger create_free_subscription after insert on public.profiles
  for each row execute function private.create_free_subscription();

revoke all on all functions in schema private from public;
revoke all on all tables in schema private from public;
grant usage on schema private to authenticated;
grant execute on function
  private.can_access_athlete(text, text, text),
  private.can_access_activity(uuid, text),
  private.can_access_block(uuid, text),
  private.can_access_goal(uuid, text),
  private.is_sport_available(uuid, text),
  private.is_exercise_available(uuid, uuid),
  private.is_milestone_activity(uuid, uuid)
to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security. Nothing is granted to anon.
-- ---------------------------------------------------------------------------

do $$
declare
  target record;
begin
  for target in
    select n.nspname, c.relname
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private') and c.relkind = 'r'
  loop
    execute format('alter table %I.%I enable row level security', target.nspname, target.relname);
  end loop;
end
$$;

-- Own rows only. organizations and memberships get no grant until teams exist.
grant select, insert, update on public.profiles to authenticated;
create policy profiles_select on public.profiles for select to authenticated
  using (user_id = (select auth.uid()));
create policy profiles_insert on public.profiles for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- A consent is evidence: the server sets accepted_at, and it can be revoked but not rewritten.
grant select on public.consents to authenticated;
grant insert (id, user_id, kind, version) on public.consents to authenticated;
grant update (revoked_at) on public.consents to authenticated;
create policy consents_select on public.consents for select to authenticated
  using (user_id = (select auth.uid()));
create policy consents_insert on public.consents for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy consents_update on public.consents for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select on public.plans to authenticated;
create policy plans_select on public.plans for select to authenticated using (active);

grant select on public.subscriptions to authenticated;
create policy subscriptions_select on public.subscriptions for select to authenticated
  using (user_id = (select auth.uid()));

grant select on public.ai_usage to authenticated;
create policy ai_usage_select on public.ai_usage for select to authenticated
  using (user_id = (select auth.uid()));

grant select on public.raw_imports to authenticated;
create policy raw_imports_select on public.raw_imports for select to authenticated
  using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.capture_entries to authenticated;
create policy capture_entries_select on public.capture_entries for select to authenticated
  using (user_id = (select auth.uid()));
create policy capture_entries_insert on public.capture_entries for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy capture_entries_update on public.capture_entries for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy capture_entries_delete on public.capture_entries for delete to authenticated
  using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.ai_conversations to authenticated;
create policy ai_conversations_select on public.ai_conversations for select to authenticated
  using (user_id = (select auth.uid()));
create policy ai_conversations_insert on public.ai_conversations for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy ai_conversations_update on public.ai_conversations for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy ai_conversations_delete on public.ai_conversations for delete to authenticated
  using (user_id = (select auth.uid()));

-- The backend writes messages and suggestions; the user only answers a suggestion.
grant select on public.ai_messages to authenticated;
create policy ai_messages_select on public.ai_messages for select to authenticated
  using (exists (
    select 1 from public.ai_conversations c
    where c.id = conversation_id and c.user_id = (select auth.uid())));

grant select on public.ai_suggestions to authenticated;
grant update (status, planned_session_id) on public.ai_suggestions to authenticated;
create policy ai_suggestions_select on public.ai_suggestions for select to authenticated
  using (athlete_id = (select auth.uid()));
create policy ai_suggestions_update on public.ai_suggestions for update to authenticated
  using (athlete_id = (select auth.uid())) with check (athlete_id = (select auth.uid()));

-- Catalog: the system rows are read-only for users.
grant select, insert, update on public.sports to authenticated;
create policy sports_select on public.sports for select to authenticated
  using (owner_user_id is null or private.can_access_athlete(owner_user_id, 'read', 'sports'));
create policy sports_insert on public.sports for insert to authenticated
  with check (owner_user_id = (select auth.uid()));
create policy sports_update on public.sports for update to authenticated
  using (owner_user_id = (select auth.uid())) with check (owner_user_id = (select auth.uid()));

grant select, insert, update on public.strength_exercises to authenticated;
create policy strength_exercises_select on public.strength_exercises for select to authenticated
  using (owner_user_id is null or private.can_access_athlete(owner_user_id, 'read', 'strength_exercises'));
create policy strength_exercises_insert on public.strength_exercises for insert to authenticated
  with check (owner_user_id = (select auth.uid()));
create policy strength_exercises_update on public.strength_exercises for update to authenticated
  using (owner_user_id = (select auth.uid())) with check (owner_user_id = (select auth.uid()));

grant select, insert, update, delete on public.user_sports to authenticated;
create policy user_sports_select on public.user_sports for select to authenticated
  using (user_id = (select auth.uid()));
create policy user_sports_insert on public.user_sports for insert to authenticated
  with check (user_id = (select auth.uid()) and private.is_sport_available(sport_id, user_id));
create policy user_sports_update on public.user_sports for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and private.is_sport_available(sport_id, user_id));
create policy user_sports_delete on public.user_sports for delete to authenticated
  using (user_id = (select auth.uid()));

-- Athlete data. No delete grant: users delete with deleted_at, and the account deletion cascades.
grant select, insert, update on public.goals to authenticated;
create policy goals_select on public.goals for select to authenticated
  using (private.can_access_athlete(athlete_id, 'read', 'goals'));
create policy goals_insert on public.goals for insert to authenticated
  with check (private.can_access_athlete(athlete_id, 'write', 'goals')
              and private.is_sport_available(sport_id, athlete_id));
create policy goals_update on public.goals for update to authenticated
  using (private.can_access_athlete(athlete_id, 'write', 'goals'))
  with check (private.can_access_athlete(athlete_id, 'write', 'goals')
              and private.is_sport_available(sport_id, athlete_id));

grant select, insert, update on public.planned_sessions to authenticated;
create policy planned_sessions_select on public.planned_sessions for select to authenticated
  using (private.can_access_athlete(athlete_id, 'read', 'planned_sessions'));
create policy planned_sessions_insert on public.planned_sessions for insert to authenticated
  with check (private.can_access_athlete(athlete_id, 'write', 'planned_sessions')
              and created_by_user_id = (select auth.uid())
              and private.is_sport_available(sport_id, athlete_id));
create policy planned_sessions_update on public.planned_sessions for update to authenticated
  using (private.can_access_athlete(athlete_id, 'write', 'planned_sessions'))
  with check (private.can_access_athlete(athlete_id, 'write', 'planned_sessions')
              and private.is_sport_available(sport_id, athlete_id));

grant select, insert, update on public.activities to authenticated;
create policy activities_select on public.activities for select to authenticated
  using (private.can_access_athlete(athlete_id, 'read', 'activities'));
create policy activities_insert on public.activities for insert to authenticated
  with check (private.can_access_athlete(athlete_id, 'write', 'activities')
              and private.is_sport_available(sport_id, athlete_id));
create policy activities_update on public.activities for update to authenticated
  using (private.can_access_athlete(athlete_id, 'write', 'activities'))
  with check (private.can_access_athlete(athlete_id, 'write', 'activities')
              and private.is_sport_available(sport_id, athlete_id));

grant select, insert, update on public.calendar_periods to authenticated;
create policy calendar_periods_select on public.calendar_periods for select to authenticated
  using (private.can_access_athlete(athlete_id, 'read', 'calendar_periods'));
create policy calendar_periods_insert on public.calendar_periods for insert to authenticated
  with check (private.can_access_athlete(athlete_id, 'write', 'calendar_periods'));
create policy calendar_periods_update on public.calendar_periods for update to authenticated
  using (private.can_access_athlete(athlete_id, 'write', 'calendar_periods'))
  with check (private.can_access_athlete(athlete_id, 'write', 'calendar_periods'));

grant select, insert, update on public.rest_rules to authenticated;
create policy rest_rules_select on public.rest_rules for select to authenticated
  using (private.can_access_athlete(athlete_id, 'read', 'rest_rules'));
create policy rest_rules_insert on public.rest_rules for insert to authenticated
  with check (private.can_access_athlete(athlete_id, 'write', 'rest_rules'));
create policy rest_rules_update on public.rest_rules for update to authenticated
  using (private.can_access_athlete(athlete_id, 'write', 'rest_rules'))
  with check (private.can_access_athlete(athlete_id, 'write', 'rest_rules'));

-- Details, through their parent. They are replaced when the parent is edited, so delete is granted.
grant select, insert, update, delete on public.activity_blocks to authenticated;
create policy activity_blocks_select on public.activity_blocks for select to authenticated
  using (private.can_access_activity(activity_id, 'read'));
create policy activity_blocks_insert on public.activity_blocks for insert to authenticated
  with check (private.can_access_activity(activity_id, 'write'));
create policy activity_blocks_update on public.activity_blocks for update to authenticated
  using (private.can_access_activity(activity_id, 'write'))
  with check (private.can_access_activity(activity_id, 'write'));
create policy activity_blocks_delete on public.activity_blocks for delete to authenticated
  using (private.can_access_activity(activity_id, 'write'));

grant select, insert, update, delete on public.activity_reps to authenticated;
create policy activity_reps_select on public.activity_reps for select to authenticated
  using (private.can_access_block(block_id, 'read'));
create policy activity_reps_insert on public.activity_reps for insert to authenticated
  with check (private.can_access_block(block_id, 'write'));
create policy activity_reps_update on public.activity_reps for update to authenticated
  using (private.can_access_block(block_id, 'write'))
  with check (private.can_access_block(block_id, 'write'));
create policy activity_reps_delete on public.activity_reps for delete to authenticated
  using (private.can_access_block(block_id, 'write'));

grant select, insert, update, delete on public.strength_sets to authenticated;
create policy strength_sets_select on public.strength_sets for select to authenticated
  using (private.can_access_activity(activity_id, 'read'));
create policy strength_sets_insert on public.strength_sets for insert to authenticated
  with check (private.can_access_activity(activity_id, 'write')
              and private.is_exercise_available(exercise_id, activity_id));
create policy strength_sets_update on public.strength_sets for update to authenticated
  using (private.can_access_activity(activity_id, 'write'))
  with check (private.can_access_activity(activity_id, 'write')
              and private.is_exercise_available(exercise_id, activity_id));
create policy strength_sets_delete on public.strength_sets for delete to authenticated
  using (private.can_access_activity(activity_id, 'write'));

grant select, insert, update, delete on public.goal_milestones to authenticated;
create policy goal_milestones_select on public.goal_milestones for select to authenticated
  using (private.can_access_goal(goal_id, 'read'));
create policy goal_milestones_insert on public.goal_milestones for insert to authenticated
  with check (private.can_access_goal(goal_id, 'write')
              and (activity_id is null or private.is_milestone_activity(activity_id, goal_id)));
create policy goal_milestones_update on public.goal_milestones for update to authenticated
  using (private.can_access_goal(goal_id, 'write'))
  with check (private.can_access_goal(goal_id, 'write')
              and (activity_id is null or private.is_milestone_activity(activity_id, goal_id)));
create policy goal_milestones_delete on public.goal_milestones for delete to authenticated
  using (private.can_access_goal(goal_id, 'write'));
