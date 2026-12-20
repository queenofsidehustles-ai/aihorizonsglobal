-- Dec 20 2026 stabilization pass. Safe to run more than once. Changes no balances and no prices.
-- 1) A job's settle and release can no longer both run at the same moment (that could return credits twice).
--    Both now lock the job's hold row first, so the second one waits, sees the first, and does nothing.
-- 2) A refund or dispute for the same payment can be recorded only once, even if Stripe sends it twice at once.

create or replace function public.credits_settle(p_job uuid, p_charge int, p_kie numeric)
returns int language plpgsql security definer set search_path = public as $$
declare h record; back int; c int; b int;
begin
  select user_id, -credits as held, what into h from credit_ledger where job_id = p_job and kind = 'hold' for update;
  if h is null then return 0; end if;
  if exists (select 1 from credit_ledger where job_id = p_job and kind in ('settle','release')) then return 0; end if;
  c := greatest(0, least(coalesce(p_charge, h.held), h.held));
  back := h.held - c;
  update credit_wallets set balance = balance + back, updated_at = now() where user_id = h.user_id returning balance into b;
  insert into credit_ledger (user_id, kind, credits, balance_after, job_id, what, kie_credits, note)
    values (h.user_id, 'settle', back, b, p_job, h.what, p_kie, 'Charged ' || c || ' of ' || h.held || ' held');
  return c;
end $$;

create or replace function public.credits_release(p_job uuid, p_note text default null)
returns int language plpgsql security definer set search_path = public as $$
declare h record; b int;
begin
  select user_id, -credits as held, what into h from credit_ledger where job_id = p_job and kind = 'hold' for update;
  if h is null then return 0; end if;
  if exists (select 1 from credit_ledger where job_id = p_job and kind in ('settle','release')) then return 0; end if;
  update credit_wallets set balance = balance + h.held, updated_at = now() where user_id = h.user_id returning balance into b;
  insert into credit_ledger (user_id, kind, credits, balance_after, job_id, what, kie_credits, note)
    values (h.user_id, 'release', h.held, b, p_job, h.what, 0, coalesce(p_note, 'It did not work, so every credit came back'));
  return h.held;
end $$;

create unique index if not exists credit_ledger_refund_once on public.credit_ledger (payment_intent) where kind = 'refund';

revoke all on function public.credits_settle(uuid, int, numeric) from public, anon, authenticated;
revoke all on function public.credits_release(uuid, text) from public, anon, authenticated;
grant execute on function public.credits_settle(uuid, int, numeric), public.credits_release(uuid, text) to service_role;
