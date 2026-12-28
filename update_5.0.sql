-- Darul Furqan 5.0: an optional period on a donation receipt (for example "1 July to 1 November").
-- Run once in the Darul Furqan SQL Editor (safe to run again).
alter table public.donations add column if not exists period_note text not null default '';
