create schema auth; create table auth.users(id uuid primary key);
create table characters(id uuid primary key, user_id uuid);
create table credit_settings(id int primary key, enabled boolean, welcome_on boolean, welcome_credits int);
insert into credit_settings values(1,true,false,0);
create table credit_wallets(user_id uuid primary key references auth.users, balance int not null default 0, welcomed boolean not null default false, updated_at timestamptz not null default now());
create table credit_ledger(id bigint generated always as identity primary key, user_id uuid not null, kind text not null check(kind in ('purchase','welcome','hold','settle','release','refund','adjust')), credits int not null, balance_after int, job_id uuid, what text, kie_credits numeric, note text, created_at timestamptz not null default now());
create unique index credit_ledger_job_once on credit_ledger(job_id,kind) where kind in ('hold','settle','release');
create table credit_character_packs(user_id uuid not null, character_id uuid not null, engine text not null, redos_left int not null default 1, sheet_left int not null default 1, paid_job uuid, price int not null, created_at timestamptz not null default now(), primary key(user_id,character_id));
create table make_jobs(id uuid primary key default gen_random_uuid(), user_id uuid not null, mode text not null check(mode in ('try_on','change','sheet','scene','move','outfit','ready')), character_id uuid, shoot_id uuid, title text, scene text, category text, changes text, source_path text, task_id text, status text not null default 'working' check(status in ('working','done','failed')), result_path text, error text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), credits numeric, trial boolean not null default false, by_dramatina boolean not null default false, made_at timestamptz, claimed_at timestamptz, paid_with text, credit_part text, credit_flat int, stage text, stage_data jsonb, stage_credits numeric not null default 0);
create table dramatina_runs(id uuid primary key default gen_random_uuid(), user_id uuid not null, command text not null, plan jsonb not null default '{}', status text not null default 'planned', price int, product_id uuid, look_jobs uuid[] not null default '{}', video_jobs uuid[] not null default '{}', looks int not null default 0, videos int not null default 0, checks jsonb not null default '[]', created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create function credits_release(p_job uuid,p_note text default null) returns int language plpgsql as $f$ declare h record; b int; begin
  select user_id,-credits as held,what into h from credit_ledger where job_id=p_job and kind='hold' for update; if h is null then return 0; end if;
  if exists(select 1 from credit_ledger where job_id=p_job and kind in ('settle','release')) then return 0; end if;
  update credit_wallets set balance=balance+h.held where user_id=h.user_id returning balance into b;
  insert into credit_ledger(user_id,kind,credits,balance_after,job_id,what,kie_credits,note) values(h.user_id,'release',h.held,b,p_job,h.what,0,p_note); return h.held; end $f$;
create function credits_settle(p_job uuid,p_charge int,p_kie numeric) returns int language plpgsql as $f$ declare h record; back int; c int; b int; begin
  select user_id,-credits as held,what into h from credit_ledger where job_id=p_job and kind='hold' for update; if h is null then return 0; end if;
  if exists(select 1 from credit_ledger where job_id=p_job and kind in ('settle','release')) then return 0; end if;
  c:=greatest(0,least(coalesce(p_charge,h.held),h.held)); back:=h.held-c;
  update credit_wallets set balance=balance+back where user_id=h.user_id returning balance into b;
  insert into credit_ledger(user_id,kind,credits,balance_after,job_id,what,kie_credits,note) values(h.user_id,'settle',back,b,p_job,h.what,p_kie,''); return c; end $f$;
create function credits_pack_use(p_user uuid,p_char uuid,p_part text,p_engine text,p_job uuid,p_price int,p_redos int) returns text language plpgsql as $f$ declare p record; rk int; prk int; n int; begin
  rk:=case p_engine when 'pro' then 3 when 'gpt' then 2 else 1 end;
  select * into p from credit_character_packs where user_id=p_user and character_id=p_char for update;
  if p is null then insert into credit_character_packs(user_id,character_id,engine,redos_left,sheet_left,paid_job,price) values(p_user,p_char,coalesce(p_engine,'budget'),greatest(0,p_redos),case when p_part='sheet' then 0 else 1 end,p_job,p_price) on conflict do nothing; get diagnostics n=row_count; return case when n=1 then 'pack' else 'normal' end; end if;
  prk:=case p.engine when 'pro' then 3 when 'gpt' then 2 else 1 end; if rk>prk then return 'normal'; end if;
  if p_part='sheet' then update credit_character_packs set sheet_left=sheet_left-1 where user_id=p_user and character_id=p_char and sheet_left>0; get diagnostics n=row_count; return case when n=1 then 'sheet' else 'normal' end; end if;
  update credit_character_packs set redos_left=redos_left-1 where user_id=p_user and character_id=p_char and redos_left>0; get diagnostics n=row_count; return case when n=1 then 'redo' else 'normal' end; end $f$;
create function dramatina_take(p_run uuid,p_user uuid,p_kind text,p_job uuid) returns boolean language plpgsql as $f$ declare ok uuid; begin
  if p_kind='video' then update dramatina_runs set videos=videos+1,video_jobs=array_append(video_jobs,p_job) where id=p_run and user_id=p_user and status='paid' and videos<2 returning id into ok;
  else update dramatina_runs set looks=looks+1,look_jobs=array_append(look_jobs,p_job) where id=p_run and user_id=p_user and status='paid' and looks<3 returning id into ok; end if; return ok is not null; end $f$;
create function dramatina_untake(p_run uuid,p_job uuid) returns void language plpgsql as $f$ begin update dramatina_runs set videos=case when p_job=any(video_jobs) then videos-1 else videos end,looks=case when p_job=any(look_jobs) then looks-1 else looks end,video_jobs=array_remove(video_jobs,p_job),look_jobs=array_remove(look_jobs,p_job) where id=p_run; end $f$;
