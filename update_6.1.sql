-- Version 6.1: an optional photo of the bill on an expense. Only the Head Admin and the Accountant see it.
-- Run once in the SQL Editor of TQC and of Darul Furqan, after update_6.0.sql. Safe to run again.
begin;
create table if not exists public.expense_bills (
  expense_id bigint primary key references public.expenses(id) on delete cascade,
  path text not null check (path ~ ('^' || expense_id || '-[0-9]+\.jpg$')),
  added_by text not null default public.my_email(),
  added_at timestamptz not null default now()
);
alter table public.expense_bills enable row level security;
revoke all on public.expense_bills from anon, authenticated;
grant select, insert, update on public.expense_bills to authenticated;
drop policy if exists bills_read on public.expense_bills;
create policy bills_read on public.expense_bills for select to authenticated using (my_role() in ('head','accountant'));
drop policy if exists bills_add on public.expense_bills;
create policy bills_add on public.expense_bills for insert to authenticated with check (my_role() in ('head','accountant'));
-- Only the Head Admin changes a photo that is already there.
drop policy if exists bills_change on public.expense_bills;
create policy bills_change on public.expense_bills for update to authenticated using (my_role() = 'head') with check (my_role() = 'head');

-- A private box for the pictures: small JPEG files only, never deleted or overwritten by the app.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bills', 'bills', false, 409600, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists bill_files_read on storage.objects;
create policy bill_files_read on storage.objects for select to authenticated using (bucket_id = 'bills' and public.my_role() in ('head','accountant'));
drop policy if exists bill_files_add on storage.objects;
create policy bill_files_add on storage.objects for insert to authenticated with check (bucket_id = 'bills' and public.my_role() in ('head','accountant'));
commit;
select 'OK' as result;
