-- Darul Furqan: Masjid fund. Safe to run again.
alter table public.donations drop constraint if exists donations_fund_check;
alter table public.donations add constraint donations_fund_check check (fund in ('zakat','sadaqah','donation','fitrah','madrasa','masjid','other'));
alter table public.expenses drop constraint if exists expenses_fund_check;
alter table public.expenses add constraint expenses_fund_check check (fund in ('fees','donation','zakat','sadaqah','fitrah','madrasa','masjid','other'));
alter table if exists public.salary_payments drop constraint if exists salary_payments_fund_check;
alter table if exists public.salary_payments add constraint salary_payments_fund_check check (fund in ('fees','donation','zakat','sadaqah','fitrah','madrasa','masjid','other'));
select 'OK' as result;
