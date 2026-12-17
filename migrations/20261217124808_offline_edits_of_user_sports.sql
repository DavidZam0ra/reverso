-- Offline edits of the profile and the user's sports, uploaded by POST /api/sync (docs/adr/0001).

-- A removed sport leaves a mark. Without it, an older edit from another device would bring it back.
alter table public.user_sports add column deleted_at timestamptz;
comment on column public.user_sports.deleted_at is 'Set when the user removes the sport. Rows are never deleted by the app.';

-- Applies a batch in one round trip. security invoker: grants, RLS and checks apply to every change,
-- and the owner is always auth.uid(). One refused change does not undo the others.
create function public.apply_client_changes(p_changes jsonb)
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
    select c.id, c.entity, c.display_name, c.timezone, c.sport_id, c.is_primary, c.is_removed,
           -- A device clock ahead of time must not win over every later edit.
           least(c.edited_at, now()) as edited_at
    from jsonb_to_recordset(p_changes) as c(
      id uuid, entity text, edited_at timestamptz, display_name text, timezone text,
      sport_id uuid, is_primary boolean, is_removed boolean)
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
      end if;
    exception
      when insufficient_privilege or integrity_constraint_violation or not_null_violation
        or check_violation or foreign_key_violation then
        touched := null;
    end;

    change_id := change.id;
    result := case when touched is null then 'rejected' when touched = 0 then 'stale' else 'applied' end;
    return next;
  end loop;
end
$$;

revoke all on function public.apply_client_changes(jsonb) from public, anon;
grant execute on function public.apply_client_changes(jsonb) to authenticated;
