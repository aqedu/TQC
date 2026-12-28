-- Version 5.2: the head's signature and the office stamp, printed on receipts and papers.
-- For Darul Furqan. Safe to run again.
begin;
create table if not exists public.school_seal (
  kind text primary key check (kind in ('signature','stamp')),
  image text not null check (image like 'data:image/png;base64,%' and length(image) <= 700000)
);
alter table public.school_seal enable row level security;
revoke all on public.school_seal from anon, authenticated;
grant select, insert, update, delete on public.school_seal to authenticated;
-- Teachers cannot read them.
drop policy if exists seal_read on public.school_seal;
create policy seal_read on public.school_seal for select to authenticated using (public.my_role() in ('head','accountant','admission_officer'));
drop policy if exists seal_add on public.school_seal;
create policy seal_add on public.school_seal for insert to authenticated with check (public.my_role() = 'head');
drop policy if exists seal_edit on public.school_seal;
create policy seal_edit on public.school_seal for update to authenticated using (public.my_role() = 'head') with check (public.my_role() = 'head');
drop policy if exists seal_remove on public.school_seal;
create policy seal_remove on public.school_seal for delete to authenticated using (public.my_role() = 'head');
drop policy if exists owner_no_read on public.school_seal;
create policy owner_no_read on public.school_seal as restrictive for select to authenticated using (not public.is_owner());
drop policy if exists owner_no_insert on public.school_seal;
create policy owner_no_insert on public.school_seal as restrictive for insert to authenticated with check (not public.is_owner());
drop policy if exists owner_no_update on public.school_seal;
create policy owner_no_update on public.school_seal as restrictive for update to authenticated using (not public.is_owner());
drop policy if exists owner_no_delete on public.school_seal;
create policy owner_no_delete on public.school_seal as restrictive for delete to authenticated using (not public.is_owner());
commit;
