-- Darul Furqan: Madrasa fund, and JazzCash / UBL as ways to pay. Safe to run again.
-- Old records and old choices stay valid.
alter table public.donations drop constraint if exists donations_fund_check;
alter table public.donations add constraint donations_fund_check check (fund in ('zakat','sadaqah','donation','fitrah','madrasa','other'));
alter table public.donations drop constraint if exists donations_method_check;
alter table public.donations add constraint donations_method_check check (method in ('cash','cheque','draft','bank','online','jazzcash','ubl'));

alter table public.expenses drop constraint if exists expenses_fund_check;
alter table public.expenses add constraint expenses_fund_check check (fund in ('fees','donation','zakat','sadaqah','fitrah','madrasa','other'));
alter table public.expenses drop constraint if exists expenses_method_check;
alter table public.expenses add constraint expenses_method_check check (method in ('cash','cheque','bank','online','jazzcash','ubl'));

alter table public.fee_payments drop constraint if exists fee_payments_method_check;
alter table public.fee_payments add constraint fee_payments_method_check check (method in ('cash','bank','online','jazzcash','ubl'));

alter table if exists public.salary_payments drop constraint if exists salary_payments_fund_check;
alter table if exists public.salary_payments add constraint salary_payments_fund_check check (fund in ('fees','donation','zakat','sadaqah','fitrah','madrasa','other'));
alter table if exists public.salary_payments drop constraint if exists salary_payments_method_check;
alter table if exists public.salary_payments add constraint salary_payments_method_check check (method in ('cash','cheque','bank','online','jazzcash','ubl'));

select 'OK' as result;
