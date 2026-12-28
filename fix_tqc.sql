-- TQC only. Adds the two missed updates (4.8 and 5.1). Safe to run again. No record is deleted.
-- Version 4.8: the extra answers of the admission form. For both schools; run after update_4.7.sql. Safe to run again.
-- Kept apart from students because they hold ID card numbers and health notes: Head Admin and Admission Officer only.
begin;
create table if not exists public.student_details (
  student_id bigint primary key references public.students(id) on delete cascade,
  form jsonb not null default '{}'::jsonb
);
alter table public.student_details enable row level security;
revoke all on public.student_details from anon, authenticated;
grant select, insert, update on public.student_details to authenticated;
drop policy if exists details_all on public.student_details;
create policy details_all on public.student_details for all to authenticated
  using (public.my_role() in ('head','admission_officer')) with check (public.my_role() in ('head','admission_officer'));
drop policy if exists owner_no_read on public.student_details;
create policy owner_no_read on public.student_details as restrictive for select to authenticated using (not public.is_owner());
drop policy if exists owner_no_insert on public.student_details;
create policy owner_no_insert on public.student_details as restrictive for insert to authenticated with check (not public.is_owner());
drop policy if exists owner_no_update on public.student_details;
create policy owner_no_update on public.student_details as restrictive for update to authenticated using (not public.is_owner());
commit;

-- Version 5.1: the Head Admin may correct the amount of a donation receipt; every correction is kept
-- and only the Head Admin can read it. For both schools. Safe to run again. (Includes update_5.0.)
begin;
alter table public.donations add column if not exists period_note text not null default '';
create table if not exists public.donation_edits (
  id bigint generated always as identity primary key,
  donation_id bigint not null references public.donations(id) on delete cascade,
  old_amount numeric(12,2) not null,
  new_amount numeric(12,2) not null,
  edited_by text not null default '',
  edited_at timestamptz not null default now()
);
alter table public.donation_edits enable row level security;
-- Nobody writes here directly: the trigger below is the only writer.
revoke all on public.donation_edits from anon, authenticated;
grant select on public.donation_edits to authenticated;
drop policy if exists edits_read on public.donation_edits;
create policy edits_read on public.donation_edits for select to authenticated using (public.my_role() = 'head');
drop policy if exists owner_no_read on public.donation_edits;
create policy owner_no_read on public.donation_edits as restrictive for select to authenticated using (not public.is_owner());
-- A saved receipt can be cancelled once with a reason, or have its amount corrected. Nothing else changes.
-- (Only the Head Admin may update donations at all: policy donations_cancel.)
create or replace function public.donation_edit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.cancelled then raise exception 'receipt cannot be changed'; end if;
  if new.cancelled then
    if btrim(new.cancel_reason) = '' or (to_jsonb(new) - 'cancelled' - 'cancel_reason') <> (to_jsonb(old) - 'cancelled' - 'cancel_reason') then
      raise exception 'receipt cannot be changed';
    end if;
  else
    if new.amount = old.amount or (to_jsonb(new) - 'amount') <> (to_jsonb(old) - 'amount') then
      raise exception 'receipt cannot be changed';
    end if;
    insert into donation_edits (donation_id, old_amount, new_amount, edited_by)
      values (old.id, old.amount, new.amount, lower(auth.jwt() ->> 'email'));
  end if;
  return new;
end $$;
commit;
select 'DONE' as result;
