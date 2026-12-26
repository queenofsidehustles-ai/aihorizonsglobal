alter table make_jobs add column director_run_id uuid;
create table director_runs(id uuid primary key, hold_id uuid, user_id uuid, max_credits int, manifest jsonb);
create function director_reserved_id(p_id uuid) returns boolean language sql stable as $f$ select exists(select 1 from director_runs r where r.id=p_id or r.hold_id=p_id) $f$;
create function credits_hold(p_user uuid,p_job uuid,p_amount int,p_what text) returns int language plpgsql as $f$ declare b int; h record; begin
  if p_amount<1 then return -1; end if;
  if director_reserved_id(p_job) then return -1; end if;
  select user_id,credits,what into h from credit_ledger where job_id=p_job and kind='hold';
  if found then if h.user_id<>p_user or h.credits<>-p_amount or h.what is distinct from p_what or exists(select 1 from credit_ledger where job_id=p_job and kind in ('settle','release')) then return -1; end if; select balance into b from credit_wallets where user_id=p_user; return coalesce(b,0); end if;
  update credit_wallets set balance=balance-p_amount where user_id=p_user and balance>=p_amount returning balance into b; if b is null then return -1; end if;
  insert into credit_ledger(user_id,kind,credits,balance_after,job_id,what) values(p_user,'hold',-p_amount,b,p_job,p_what); return b; end $f$;
