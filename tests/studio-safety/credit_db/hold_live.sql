create function credits_hold(p_user uuid,p_job uuid,p_amount int,p_what text) returns int language plpgsql as $f$ declare b int; begin
  if p_amount<1 then return -1; end if;
  if exists(select 1 from credit_ledger where job_id=p_job and kind='hold') then select balance into b from credit_wallets where user_id=p_user; return coalesce(b,0); end if;
  update credit_wallets set balance=balance-p_amount where user_id=p_user and balance>=p_amount returning balance into b; if b is null then return -1; end if;
  insert into credit_ledger(user_id,kind,credits,balance_after,job_id,what) values(p_user,'hold',-p_amount,b,p_job,p_what); return b; end $f$;
