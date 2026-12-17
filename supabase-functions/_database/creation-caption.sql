-- Independent studio-owned caption budget. Failed/unknown requests retain their reservation.
create table public.caption_settings (
 id int primary key check(id=1), enabled boolean not null default true,
 day_cap numeric not null default 1 check(day_cap between 0 and 50),
 month_cap numeric not null default 10 check(month_cap between 0 and 500),
 member_day int not null default 10 check(member_day between 0 and 500),
 updated_at timestamptz not null default now()
);
insert into public.caption_settings(id) values(1);
create table public.caption_log (
 id uuid primary key default gen_random_uuid(), user_id uuid not null,
 status text not null default 'held' check(status in ('held','done','failed')),
 cost numeric not null check(cost>=0), tokens_in int, tokens_out int,
 created_at timestamptz not null default now()
);
create index caption_log_time on public.caption_log(created_at);
create index caption_log_user_time on public.caption_log(user_id,created_at);
alter table public.caption_settings enable row level security;
alter table public.caption_log enable row level security;
revoke all on public.caption_settings, public.caption_log from public, anon, authenticated;
grant select, insert, update on public.caption_settings, public.caption_log to service_role;
create function public.caption_hold(p_user uuid) returns jsonb language plpgsql security invoker set search_path='' as $$
declare s public.caption_settings; d numeric; m numeric; ud int; v uuid;
 reserve constant numeric := 0.004;
 d0 timestamptz := date_trunc('day',now() at time zone 'America/New_York') at time zone 'America/New_York';
 m0 timestamptz := date_trunc('month',now() at time zone 'America/New_York') at time zone 'America/New_York';
begin
 select * into s from public.caption_settings where id=1 for update;
 if not found or not s.enabled then return jsonb_build_object('no','off'); end if;
 select coalesce(sum(cost) filter(where created_at>=d0),0),coalesce(sum(cost),0),count(*) filter(where created_at>=d0 and user_id=p_user)
 into d,m,ud from public.caption_log where created_at>=m0;
 if d+reserve>s.day_cap then return jsonb_build_object('no','day'); end if;
 if m+reserve>s.month_cap then return jsonb_build_object('no','month'); end if;
 if ud>=s.member_day then return jsonb_build_object('no','mine_day'); end if;
 insert into public.caption_log(user_id,cost) values(p_user,reserve) returning id into v;
 return jsonb_build_object('id',v);
end $$;
create function public.caption_summary() returns jsonb language sql security invoker set search_path='' as $$
 select jsonb_build_object('today',jsonb_build_object('cost',coalesce(sum(cost) filter(where created_at>=date_trunc('day',now() at time zone 'America/New_York') at time zone 'America/New_York'),0),'n',count(*) filter(where created_at>=date_trunc('day',now() at time zone 'America/New_York') at time zone 'America/New_York')),
 'month',jsonb_build_object('cost',coalesce(sum(cost),0),'n',count(*))) from public.caption_log
 where created_at>=date_trunc('month',now() at time zone 'America/New_York') at time zone 'America/New_York'
$$;
revoke all on function public.caption_hold(uuid), public.caption_summary() from public, anon, authenticated;
grant execute on function public.caption_hold(uuid), public.caption_summary() to service_role;
