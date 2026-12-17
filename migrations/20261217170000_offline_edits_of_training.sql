-- Offline edits of activities, goals, custom sports and custom exercises. Each entity gets its own
-- function in `private` (not served by the Data API), so apply_client_changes only picks one.
-- All of them are security invoker: grants, RLS and checks apply, and the owner is always auth.uid().

alter table public.strength_sets add column rest_s integer check (rest_s between 0 and 86400);
comment on column public.strength_sets.rest_s is 'Rest after the set.';

-- Each save returns how many rows it changed: 0 means that a newer edit had already won.

create function private.save_calendar_period(p_id uuid, p_record jsonb, p_edited_at timestamptz) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  r public.calendar_periods := jsonb_populate_record(null::public.calendar_periods, p_record);
  touched integer;
begin
  insert into public.calendar_periods as t (id, start_date, end_date, kind, label, edited_at)
  values (p_id, r.start_date, r.end_date, r.kind, r.label, p_edited_at)
  on conflict (id) do update
  set start_date = excluded.start_date, end_date = excluded.end_date, kind = excluded.kind,
      label = excluded.label, edited_at = excluded.edited_at, deleted_at = null
  where t.edited_at <= excluded.edited_at;
  get diagnostics touched = row_count;
  return touched;
end
$$;

create function private.save_rest_rule(p_id uuid, p_record jsonb, p_edited_at timestamptz) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  r public.rest_rules := jsonb_populate_record(null::public.rest_rules, p_record);
  touched integer;
begin
  insert into public.rest_rules as t (id, kind, weekdays, valid_from, valid_to, edited_at)
  values (p_id, r.kind, r.weekdays, r.valid_from, r.valid_to, p_edited_at)
  on conflict (id) do update
  set kind = excluded.kind, weekdays = excluded.weekdays, valid_from = excluded.valid_from,
      valid_to = excluded.valid_to, edited_at = excluded.edited_at, deleted_at = null
  where t.edited_at <= excluded.edited_at;
  get diagnostics touched = row_count;
  return touched;
end
$$;

create function private.save_planned_session(p_id uuid, p_record jsonb, p_edited_at timestamptz) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  r public.planned_sessions := jsonb_populate_record(null::public.planned_sessions, p_record);
  touched integer;
begin
  insert into public.planned_sessions as t (
    id, local_date, sport_id, title, structure, target_duration_s, target_distance_m, target_pace_s_per_km,
    notes, goal_id, outcome_override, outcome_reason, outcome_reason_category, edited_at)
  values (
    p_id, r.local_date, r.sport_id, r.title, r.structure, r.target_duration_s, r.target_distance_m,
    r.target_pace_s_per_km, r.notes, r.goal_id, r.outcome_override, r.outcome_reason, r.outcome_reason_category,
    p_edited_at)
  on conflict (id) do update
  set local_date = excluded.local_date, sport_id = excluded.sport_id, title = excluded.title,
      structure = excluded.structure, target_duration_s = excluded.target_duration_s,
      target_distance_m = excluded.target_distance_m, target_pace_s_per_km = excluded.target_pace_s_per_km,
      notes = excluded.notes, goal_id = excluded.goal_id, outcome_override = excluded.outcome_override,
      outcome_reason = excluded.outcome_reason, outcome_reason_category = excluded.outcome_reason_category,
      edited_at = excluded.edited_at, deleted_at = null
  where t.edited_at <= excluded.edited_at;
  get diagnostics touched = row_count;
  return touched;
end
$$;

-- The series and sets are replaced as a whole: the device always sends all of them.
create function private.save_activity(p_id uuid, p_record jsonb, p_edited_at timestamptz) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  r public.activities := jsonb_populate_record(null::public.activities, p_record);
  touched integer;
  block record;
  new_block_id uuid;
begin
  insert into public.activities as t (
    id, planned_session_id, sport_id, title, started_at, local_date, timezone, duration_s, distance_m,
    elevation_gain_m, avg_hr, max_hr, rpe, feeling, notes, extra, source, external_id, edited_at)
  values (
    p_id, r.planned_session_id, r.sport_id, r.title, r.started_at, r.local_date, r.timezone, r.duration_s,
    r.distance_m, r.elevation_gain_m, r.avg_hr, r.max_hr, r.rpe, r.feeling, r.notes, r.extra, r.source,
    r.external_id, p_edited_at)
  on conflict (id) do update  -- The origin of an activity does not change when it is edited.
  set planned_session_id = excluded.planned_session_id, sport_id = excluded.sport_id, title = excluded.title,
      started_at = excluded.started_at, local_date = excluded.local_date, timezone = excluded.timezone,
      duration_s = excluded.duration_s, distance_m = excluded.distance_m,
      elevation_gain_m = excluded.elevation_gain_m, avg_hr = excluded.avg_hr, max_hr = excluded.max_hr,
      rpe = excluded.rpe, feeling = excluded.feeling, notes = excluded.notes, extra = excluded.extra,
      edited_at = excluded.edited_at, deleted_at = null
  where t.edited_at <= excluded.edited_at;
  get diagnostics touched = row_count;
  if touched = 0 then
    return 0;
  end if;

  delete from public.activity_blocks b where b.activity_id = p_id;
  delete from public.strength_sets s where s.activity_id = p_id;

  for block in select b.value, b.ordinality - 1 as position from jsonb_array_elements(p_record -> 'blocks') with ordinality b
  loop
    insert into public.activity_blocks (activity_id, position, label, rest_s)
    values (p_id, block.position, block.value ->> 'label', (block.value ->> 'restS')::integer)
    returning id into new_block_id;
    insert into public.activity_reps (block_id, position, distance_m, duration_s, avg_hr)
    select new_block_id, rep.ordinality - 1, (rep.value ->> 'distanceM')::numeric,
           (rep.value ->> 'durationS')::numeric, (rep.value ->> 'avgHr')::smallint
    from jsonb_array_elements(block.value -> 'reps') with ordinality rep;
  end loop;

  insert into public.strength_sets (activity_id, exercise_id, position, set_index, reps, weight_kg, duration_s, rpe, rest_s)
  select p_id, (s.value ->> 'exerciseId')::uuid, s.ordinality - 1,
         row_number() over (partition by s.value ->> 'exerciseId' order by s.ordinality) - 1,
         (s.value ->> 'reps')::smallint, (s.value ->> 'weightKg')::numeric, (s.value ->> 'durationS')::numeric,
         (s.value ->> 'rpe')::numeric, (s.value ->> 'restS')::integer
  from jsonb_array_elements(p_record -> 'sets') with ordinality s;
  return touched;
end
$$;

create function private.save_goal(p_id uuid, p_record jsonb, p_edited_at timestamptz) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  r public.goals := jsonb_populate_record(null::public.goals, p_record);
  touched integer;
begin
  insert into public.goals as t (
    id, sport_id, name, event_date, start_date, distance_m, target_time_s, priority, status, result_time_s, edited_at)
  values (
    p_id, r.sport_id, r.name, r.event_date, r.start_date, r.distance_m, r.target_time_s, r.priority, r.status,
    r.result_time_s, p_edited_at)
  on conflict (id) do update
  set sport_id = excluded.sport_id, name = excluded.name, event_date = excluded.event_date,
      start_date = excluded.start_date, distance_m = excluded.distance_m, target_time_s = excluded.target_time_s,
      priority = excluded.priority, status = excluded.status, result_time_s = excluded.result_time_s,
      edited_at = excluded.edited_at, deleted_at = null
  where t.edited_at <= excluded.edited_at;
  get diagnostics touched = row_count;
  if touched = 0 then
    return 0;
  end if;
  delete from public.goal_milestones m where m.goal_id = p_id;
  insert into public.goal_milestones (goal_id, description, due_date, achieved_at)
  select p_id, m.value ->> 'description', (m.value ->> 'dueDate')::date,
         case when (m.value ->> 'isAchieved')::boolean then p_edited_at end
  from jsonb_array_elements(p_record -> 'milestones') with ordinality m
  order by m.ordinality;
  return touched;
end
$$;

-- Custom sports and exercises have no history of edits: the last to arrive wins.
create function private.save_custom_sport(p_id uuid, p_record jsonb) returns integer
language sql security invoker set search_path = '' as $$
  insert into public.sports (id, owner_user_id, slug, name_es, family, template)
  values (p_id, (select auth.uid()), replace(p_id::text, '-', ''), p_record ->> 'name', p_record ->> 'family',
          p_record ->> 'template')
  on conflict (id) do update
  set name_es = excluded.name_es, family = excluded.family, template = excluded.template, is_active = true
  returning 1
$$;

create function private.save_custom_exercise(p_id uuid, p_record jsonb) returns integer
language sql security invoker set search_path = '' as $$
  insert into public.strength_exercises (id, owner_user_id, slug, name_es)
  values (p_id, (select auth.uid()), replace(p_id::text, '-', ''), p_record ->> 'name')
  on conflict (id) do update set name_es = excluded.name_es
  returning 1
$$;

-- Removing a record that never reached the server (made and removed without coverage) is fine too.
create function private.remove_record(p_table text, p_id uuid, p_edited_at timestamptz) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  touched integer;
  is_there boolean;
begin
  if p_table not in ('calendar_periods', 'rest_rules', 'planned_sessions', 'activities', 'goals') then
    return null;
  end if;
  execute format('update public.%I set deleted_at = $2, edited_at = $2 where id = $1 and edited_at <= $2', p_table)
  using p_id, p_edited_at;
  get diagnostics touched = row_count;
  if touched > 0 then
    return touched;
  end if;
  execute format('select exists (select from public.%I where id = $1)', p_table) into is_there using p_id;
  return case when is_there then 0 else 1 end;
end
$$;

revoke all on all functions in schema private from public;
grant execute on function
  private.save_calendar_period(uuid, jsonb, timestamptz),
  private.save_rest_rule(uuid, jsonb, timestamptz),
  private.save_planned_session(uuid, jsonb, timestamptz),
  private.save_activity(uuid, jsonb, timestamptz),
  private.save_goal(uuid, jsonb, timestamptz),
  private.save_custom_sport(uuid, jsonb),
  private.save_custom_exercise(uuid, jsonb),
  private.remove_record(text, uuid, timestamptz)
to authenticated;

create or replace function public.apply_client_changes(p_changes jsonb)
returns table (change_id uuid, result text)
language plpgsql security invoker set search_path = '' as $$
declare
  change record;
  touched integer;
begin
  if jsonb_typeof(p_changes) <> 'array' or jsonb_array_length(p_changes) > 50 then
    raise exception 'expected an array of at most 50 changes' using errcode = '22023';
  end if;

  for change in
    select c.id, c.entity, c.display_name, c.timezone, c.sport_id, c.is_primary, c.is_removed, c.record_id, c.record,
           -- A device clock ahead of time must not win over every later edit.
           least(c.edited_at, now()) as edited_at
    from jsonb_to_recordset(p_changes) as c(
      id uuid, entity text, edited_at timestamptz, display_name text, timezone text,
      sport_id uuid, is_primary boolean, is_removed boolean, record_id uuid, record jsonb)
  loop
    touched := null;
    begin
      -- `<=` in every save, so a change sent again because its answer was lost is still reported as applied.
      if change.entity = 'profile_preferences' then
        update public.profiles p
        set display_name = change.display_name, timezone = change.timezone, edited_at = change.edited_at
        where p.user_id = (select auth.uid()) and p.edited_at <= change.edited_at;
        get diagnostics touched = row_count;

      elsif change.entity = 'user_sports' then
        insert into public.user_sports as s (sport_id, is_primary, edited_at, deleted_at)
        values (change.sport_id, change.is_primary, change.edited_at,
                case when change.is_removed then change.edited_at end)
        on conflict (user_id, sport_id) do update
        set is_primary = excluded.is_primary, edited_at = excluded.edited_at, deleted_at = excluded.deleted_at
        where s.edited_at <= excluded.edited_at;
        get diagnostics touched = row_count;

      elsif change.entity = 'custom_sports' and change.is_removed then
        update public.sports s set is_active = false
        where s.id = change.record_id and s.owner_user_id = (select auth.uid());
        touched := 1;

      elsif change.is_removed then
        touched := private.remove_record(change.entity, change.record_id, change.edited_at);

      else
        -- Only the columns each function lists are written: an owner inside `record` is ignored.
        touched := case change.entity
          when 'custom_sports' then private.save_custom_sport(change.record_id, change.record)
          when 'strength_exercises' then private.save_custom_exercise(change.record_id, change.record)
          when 'calendar_periods' then private.save_calendar_period(change.record_id, change.record, change.edited_at)
          when 'rest_rules' then private.save_rest_rule(change.record_id, change.record, change.edited_at)
          when 'goals' then private.save_goal(change.record_id, change.record, change.edited_at)
          when 'planned_sessions' then private.save_planned_session(change.record_id, change.record, change.edited_at)
          when 'activities' then private.save_activity(change.record_id, change.record, change.edited_at)
        end;
      end if;
    exception
      when insufficient_privilege or integrity_constraint_violation or not_null_violation
        or check_violation or foreign_key_violation or unique_violation or data_exception then
        touched := null;
    end;

    change_id := change.id;
    result := case when touched is null then 'rejected' when touched = 0 then 'stale' else 'applied' end;
    return next;
  end loop;
end
$$;
