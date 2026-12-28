-- Darul Furqan only. Adds the missed update 4.8. Safe to run again. No record is deleted.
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
select 'DONE' as result;
