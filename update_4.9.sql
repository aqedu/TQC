-- Version 4.9: the weekly and monthly summary emails for the Head Admin. For both schools; run after update_4.8.sql. Safe to run again.
-- The Head Admin makes a report key in the app. A small script in their own Gmail uses it to read totals only:
-- no phone numbers, ID card numbers or student names.
begin;
create table if not exists public.report_keys (
  id boolean primary key default true check (id),
  key_hash text not null,
  made_by text not null
);
alter table public.report_keys enable row level security;
revoke all on public.report_keys from anon, authenticated;

-- A new key replaces the old one, so an old copy of the script stops working.
create or replace function public.make_report_key() returns text language plpgsql security definer set search_path = public as $$
declare k text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if my_role() is distinct from 'head' or is_owner() then raise exception 'head only'; end if;
  insert into report_keys (id, key_hash, made_by) values (true, encode(sha256(convert_to(k, 'UTF8')), 'hex'), my_email())
    on conflict (id) do update set key_hash = excluded.key_hash, made_by = excluded.made_by;
  return k;
end $$;

-- The last seven days (or this month), Pakistan time. The key stops working if the person who made it is no longer a Head Admin.
-- monthly = true: from the first of this month instead.
drop function if exists public.weekly_report(text);
create or replace function public.weekly_report(report_key text, monthly boolean default false) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  d2 date := (now() at time zone 'Asia/Karachi')::date;
  d1 date := case when monthly then date_trunc('month', d2)::date else d2 - 6 end;
begin
  if not exists (select 1 from report_keys k join allowed_users u on u.email = k.made_by and u.role = 'head' and u.active
    where k.key_hash = encode(sha256(convert_to(coalesce(report_key, ''), 'UTF8')), 'hex'))
  then raise exception 'wrong report key'; end if;
  return jsonb_build_object(
    'from', d1, 'to', d2, 'monthly', monthly,
    'students', (select count(*) from students where status = 'active'),
    'joined', (select count(*) from students where admission_date between d1 and d2),
    'left', (select count(*) from students where status <> 'active' and status_date between d1 and d2),
    'classes', (select coalesce(jsonb_agg(x order by x.name), '[]') from (
      select c.name, count(*) filter (where a.status = 'present') as present, count(*) filter (where a.status = 'absent') as absent,
        count(*) filter (where a.status = 'late') as late
      from classes c join attendance a on a.class_id = c.id and a.date between d1 and d2 group by c.id, c.name) x),
    'staff', (
      with marks as (
        select s.email, s.date, coalesce(nullif(s.status, ''), case when s.check_in is not null then 'present' else '' end) as state
        from staff_attendance s where s.date between d1 and d2 and not exists (select 1 from staff_holidays h where h.date = s.date)),
      days as (select distinct date from marks where state <> '')
      select coalesce(jsonb_agg(x order by x.name), '[]') from (
        select coalesce(nullif(btrim(u.full_name), ''), split_part(u.email, '@', 1)) as name,
          count(*) filter (where m.state = 'present') as present,
          count(*) filter (where m.state = 'leave') as leave,
          count(d.date) filter (where m.state = 'absent' or (coalesce(m.state, '') = '' and d.date <> d2)) as absent
        from allowed_users u left join days d on true left join marks m on m.email = u.email and m.date = d.date
        where u.active and u.role in ('teacher','accountant','admission_officer')
        group by u.email, u.full_name) x),
    'fees', (select coalesce(sum(amount), 0) from fee_payments where paid_on between d1 and d2),
    'pending', (select coalesce(sum(amount - paid), 0) from fee_invoices where amount > paid),
    'donations', (select coalesce(sum(amount), 0) from donations where not cancelled and received_on between d1 and d2),
    'expenses', (select coalesce(sum(amount), 0) from expenses where not cancelled and spent_on between d1 and d2));
end $$;

revoke all on function public.make_report_key() from public, anon;
grant execute on function public.make_report_key() to authenticated;
revoke all on function public.weekly_report(text, boolean) from public;
grant execute on function public.weekly_report(text, boolean) to anon, authenticated;
commit;
