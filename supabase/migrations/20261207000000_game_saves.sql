-- Game saves: a backup copy of each game, written by the host in the background
-- so a refreshed or replaced host screen can pick the game back up.
--
-- The browser only ever has the public (publishable) key, so the table itself is
-- locked: no one can read or write it directly. The host goes through three
-- functions, and the two that touch a game's contents need that game's host PIN.

create extension if not exists pgcrypto with schema extensions;

create table public.games (
  code       text primary key check (code ~ '^[A-Z]{4}$'),
  pin_hash   text not null,
  state      jsonb not null,
  lease      bigint not null default 0,   -- when the current host screen took charge (ms); a newer screen wins
  seq        bigint not null default 0,   -- the game's change counter; higher is newer within one lease
  phase      text,
  updated_at timestamptz not null default now()
);

alter table public.games enable row level security;
revoke all on table public.games from anon, authenticated;

-- Save the game. Returns:
--   'ok'     saved
--   'stale'  a newer host screen has taken over this game; the caller should stand down
--   'denied' wrong PIN (or bad input)
create or replace function public.save_game(p_code text, p_pin text, p_state jsonb, p_lease bigint)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.games;
  v_seq bigint := coalesce((p_state->>'seq')::bigint, 0);
begin
  if p_code is null or p_code !~ '^[A-Z]{4}$'
     or p_pin is null or length(p_pin) not between 4 and 12
     or p_state is null or jsonb_typeof(p_state) <> 'object'
     or p_lease is null
     or octet_length(p_state::text) > 2000000 then
    return 'denied';
  end if;

  insert into public.games (code, pin_hash, state, lease, seq, phase)
  values (p_code, extensions.crypt(p_pin, extensions.gen_salt('bf', 6)), p_state, p_lease, v_seq, p_state->>'phase')
  on conflict (code) do nothing;

  if found then
    -- A new game: tidy up saves nobody has touched in a week.
    delete from public.games where updated_at < now() - interval '7 days';
    return 'ok';
  end if;

  select * into r from public.games where code = p_code for update;

  if r.pin_hash <> extensions.crypt(p_pin, r.pin_hash) then
    -- A different game once used this code. After a day it's abandoned, so the code can be reused.
    if r.updated_at < now() - interval '24 hours' then
      update public.games
         set pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf', 6)),
             state = p_state, lease = p_lease, seq = v_seq, phase = p_state->>'phase', updated_at = now()
       where code = p_code;
      return 'ok';
    end if;
    return 'denied';
  end if;

  if p_lease < r.lease then
    return 'stale';
  end if;
  if p_lease = r.lease and v_seq < r.seq then
    return 'ok';  -- an older save arrived late; the newer one is already stored
  end if;

  update public.games
     set state = p_state, lease = p_lease, seq = v_seq, phase = p_state->>'phase', updated_at = now()
   where code = p_code;
  return 'ok';
end;
$$;

-- Load a game with its PIN. Returns null when there is no such game or the PIN is wrong.
create or replace function public.load_game(p_code text, p_pin text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r public.games;
begin
  if p_code is null or p_pin is null then return null; end if;
  select * into r from public.games where code = upper(p_code);
  if not found or r.pin_hash <> extensions.crypt(p_pin, r.pin_hash) then
    return null;
  end if;
  return jsonb_build_object(
    'state', r.state,
    'lease', r.lease,
    'seq', r.seq,
    'age_ms', floor(extract(epoch from (now() - r.updated_at)) * 1000)::bigint
  );
end;
$$;

-- Is there a recent saved game under this code? Says nothing about what's in it.
create or replace function public.game_exists(p_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.games
     where code = upper(p_code) and updated_at > now() - interval '24 hours'
  );
$$;

revoke all on function public.save_game(text, text, jsonb, bigint) from public;
revoke all on function public.load_game(text, text) from public;
revoke all on function public.game_exists(text) from public;
grant execute on function public.save_game(text, text, jsonb, bigint) to anon, authenticated;
grant execute on function public.load_game(text, text) to anon, authenticated;
grant execute on function public.game_exists(text) to anon, authenticated;
