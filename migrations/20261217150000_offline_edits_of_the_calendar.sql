-- Offline edits of the calendar: planned sessions, time away and rest days (docs/modelo-datos.md §3).
-- Same contract as before: security invoker, the owner is always auth.uid() and the latest edit wins.

create or replace function public.apply_client_changes(p_changes jsonb)
returns table (change_id uuid, result text)
language plpgsql security invoker set search_path = '' as $$
declare
  change record;
  touched integer;
  period public.calendar_periods;
  rest public.rest_rules;
  session public.planned_sessions;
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
      -- `<=`, so a change sent again because its answer was lost is still reported as applied.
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

      -- Removing a record that never reached the server (made and removed without coverage) is fine too.
      elsif change.entity = 'calendar_periods' and change.is_removed then
        update public.calendar_periods t set deleted_at = change.edited_at, edited_at = change.edited_at
        where t.id = change.record_id and t.edited_at <= change.edited_at;
        touched := case when found or not exists (select from public.calendar_periods t where t.id = change.record_id) then 1 else 0 end;

      elsif change.entity = 'rest_rules' and change.is_removed then
        update public.rest_rules t set deleted_at = change.edited_at, edited_at = change.edited_at
        where t.id = change.record_id and t.edited_at <= change.edited_at;
        touched := case when found or not exists (select from public.rest_rules t where t.id = change.record_id) then 1 else 0 end;

      elsif change.entity = 'planned_sessions' and change.is_removed then
        update public.planned_sessions t set deleted_at = change.edited_at, edited_at = change.edited_at
        where t.id = change.record_id and t.edited_at <= change.edited_at;
        touched := case when found or not exists (select from public.planned_sessions t where t.id = change.record_id) then 1 else 0 end;

      -- Only the columns listed here are written: an owner or a source inside `record` is ignored.
      elsif change.entity = 'calendar_periods' then
        period := jsonb_populate_record(null::public.calendar_periods, change.record);
        insert into public.calendar_periods as t (id, start_date, end_date, kind, label, edited_at)
        values (change.record_id, period.start_date, period.end_date, period.kind, period.label, change.edited_at)
        on conflict (id) do update
        set start_date = excluded.start_date, end_date = excluded.end_date, kind = excluded.kind,
            label = excluded.label, edited_at = excluded.edited_at, deleted_at = null
        where t.edited_at <= excluded.edited_at;
        get diagnostics touched = row_count;

      elsif change.entity = 'rest_rules' then
        rest := jsonb_populate_record(null::public.rest_rules, change.record);
        insert into public.rest_rules as t (id, kind, weekdays, valid_from, valid_to, edited_at)
        values (change.record_id, rest.kind, rest.weekdays, rest.valid_from, rest.valid_to, change.edited_at)
        on conflict (id) do update
        set kind = excluded.kind, weekdays = excluded.weekdays, valid_from = excluded.valid_from,
            valid_to = excluded.valid_to, edited_at = excluded.edited_at, deleted_at = null
        where t.edited_at <= excluded.edited_at;
        get diagnostics touched = row_count;

      elsif change.entity = 'planned_sessions' then
        session := jsonb_populate_record(null::public.planned_sessions, change.record);
        insert into public.planned_sessions as t (
          id, local_date, sport_id, title, structure, target_duration_s, target_distance_m, target_pace_s_per_km,
          notes, goal_id, outcome_override, outcome_reason, outcome_reason_category, edited_at)
        values (
          change.record_id, session.local_date, session.sport_id, session.title, session.structure,
          session.target_duration_s, session.target_distance_m, session.target_pace_s_per_km, session.notes,
          session.goal_id, session.outcome_override, session.outcome_reason, session.outcome_reason_category,
          change.edited_at)
        on conflict (id) do update
        set local_date = excluded.local_date, sport_id = excluded.sport_id, title = excluded.title,
            structure = excluded.structure, target_duration_s = excluded.target_duration_s,
            target_distance_m = excluded.target_distance_m, target_pace_s_per_km = excluded.target_pace_s_per_km,
            notes = excluded.notes, goal_id = excluded.goal_id, outcome_override = excluded.outcome_override,
            outcome_reason = excluded.outcome_reason, outcome_reason_category = excluded.outcome_reason_category,
            edited_at = excluded.edited_at, deleted_at = null
        where t.edited_at <= excluded.edited_at;
        get diagnostics touched = row_count;
      end if;
    exception
      when insufficient_privilege or integrity_constraint_violation or not_null_violation
        or check_violation or foreign_key_violation or data_exception then
        touched := null;
    end;

    change_id := change.id;
    result := case when touched is null then 'rejected' when touched = 0 then 'stale' else 'applied' end;
    return next;
  end loop;
end
$$;
