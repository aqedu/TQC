-- Version 6.0: one email works on at most 2 phones (Head Admin: 3).
-- Run once in the SQL Editor of TQC and of Darul Furqan. Safe to run again.
begin;
create table if not exists public.user_devices (
  email text not null,
  device_id text not null check (length(device_id) between 8 and 64),
  session_id text not null,
  label text not null default '',
  removed boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (email, device_id)
);
alter table public.user_devices enable row level security;
revoke all on public.user_devices from anon, authenticated;  -- only the functions below touch it

-- Every permission goes through my_email(): a login that holds no phone slot gets nothing.
create or replace function public.my_email() returns text language sql stable security definer set search_path = public as $$
  select d.email from user_devices d
  where d.email = lower(auth.jwt() ->> 'email') and d.session_id = auth.jwt() ->> 'session_id' and not d.removed
  limit 1
$$;

create or replace function public.claim_device(p_device text, p_label text) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(auth.jwt() ->> 'email');
  v_session text := auth.jwt() ->> 'session_id';
  u record;
begin
  if v_email is null or v_session is null then return 'notAllowed'; end if;
  select role, owner into u from allowed_users where email = v_email and active;
  if not found then return 'notAllowed'; end if;
  perform pg_advisory_xact_lock(hashtext('user_devices.' || v_email));
  -- A removed phone has to sign in with Google again.
  if exists (select 1 from user_devices where email = v_email and session_id = v_session and removed) then return 'removed'; end if;
  update user_devices set session_id = v_session, label = left(coalesce(p_label, ''), 60), last_seen = now()
    where email = v_email and device_id = p_device and not removed;
  if found then return 'ok'; end if;
  if not coalesce(u.owner, false) and
     (select count(*) from user_devices where email = v_email and not removed) >= (case when u.role = 'head' then 3 else 2 end)
  then return case when u.role = 'head' then 'full_head' else 'full' end; end if;
  insert into user_devices (email, device_id, session_id, label) values (v_email, p_device, v_session, left(coalesce(p_label, ''), 60))
  on conflict (email, device_id) do update set session_id = excluded.session_id, label = excluded.label, removed = false, last_seen = now();
  return 'ok';
end $$;

-- Signing out frees this phone's slot.
create or replace function public.release_device(p_device text) returns void
language sql security definer set search_path = public as $$
  delete from user_devices where email = lower(auth.jwt() ->> 'email') and device_id = p_device and session_id = auth.jwt() ->> 'session_id'
$$;

-- Your own phones, or (Head Admin) anyone's.
create or replace function public.list_devices(p_email text) returns table (device_id text, label text, last_seen timestamptz, this_one boolean)
language sql stable security definer set search_path = public as $$
  select d.device_id, d.label, d.last_seen, d.session_id = auth.jwt() ->> 'session_id'
  from user_devices d
  where d.email = lower(p_email) and not d.removed
    and (lower(p_email) = lower(auth.jwt() ->> 'email') or my_role() = 'head')
  order by d.last_seen desc
$$;

-- The Head Admin may remove anyone's phone, and their own even from a phone that found no free slot.
-- Other staff remove their own only from a phone that holds a slot.
create or replace function public.remove_device(p_email text, p_device text) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_me text := lower(auth.jwt() ->> 'email');
  v_mine boolean := lower(p_email) = lower(auth.jwt() ->> 'email');
begin
  if not (coalesce(my_role() = 'head', false)
          or (v_mine and (my_email() is not null or exists (select 1 from allowed_users where email = v_me and active and role = 'head'))))
  then return false; end if;
  -- The developer's phones are not the school's to remove.
  if not v_mine and exists (select 1 from allowed_users where email = lower(p_email) and owner) then return false; end if;
  update user_devices set removed = true where email = lower(p_email) and device_id = p_device and not removed;
  return found;
end $$;

revoke all on function public.claim_device(text, text), public.release_device(text), public.list_devices(text), public.remove_device(text, text) from public, anon;
grant execute on function public.claim_device(text, text), public.release_device(text), public.list_devices(text), public.remove_device(text, text) to authenticated;
commit;
select 'OK' as result;
