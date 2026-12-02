-- Run once in this site's own Supabase project. Safe to run again.
begin;
create table if not exists public.our_shared_state (
  key text primary key,
  value jsonb,
  revision integer not null
);
create table if not exists public.our_letters (
  id uuid primary key,
  author text not null check (author in ('a','b')),
  title text not null,
  body text not null,
  image text,
  sealed boolean not null,
  opens_at timestamptz not null,
  revision integer not null
);
alter table public.our_letters add column if not exists voice text;
alter table public.our_letters add column if not exists cues jsonb;
alter table public.our_shared_state enable row level security;
alter table public.our_letters enable row level security;
revoke all on public.our_shared_state, public.our_letters from public, anon, authenticated;
grant select, insert, update on public.our_shared_state, public.our_letters to service_role;

create or replace function public.our_read_state(p_key text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('value',value,'revision',revision) from public.our_shared_state where key=p_key;
$$;

create or replace function public.our_save_state(p_key text,p_value jsonb,p_revision integer)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if p_revision=0 then
    insert into public.our_shared_state(key,value,revision) values(p_key,p_value,1) on conflict do nothing;
  else
    update public.our_shared_state set value=p_value,revision=revision+1 where key=p_key and revision=p_revision;
  end if;
  return found;
end;
$$;

create or replace function public.our_list_letters(p_member text)
returns table(id uuid,author text,title text,opens_at timestamptz,sealed boolean,revision integer,can_open boolean,released boolean)
language sql stable security invoker set search_path = '' as $$
  select l.id,l.author,l.title,l.opens_at,l.sealed,l.revision,l.author=p_member or l.opens_at<=now(),l.sealed and l.opens_at<=now()
  from public.our_letters l where p_member in ('a','b') and (l.author=p_member or l.sealed)
  order by l.opens_at desc;
$$;

create or replace function public.our_open_letter(p_member text,p_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('body',body,'image',image,'voice',voice,'cues',cues) from public.our_letters
  where p_member in ('a','b') and id=p_id and (author=p_member or (sealed and opens_at<=now()));
$$;

drop function if exists public.our_save_letter(text,uuid,text,text,text,boolean,timestamptz,integer);
create or replace function public.our_save_letter(
  p_member text,p_id uuid,p_title text,p_body text,p_image text,p_sealed boolean,p_opens_at timestamptz,p_revision integer,p_voice text default null
) returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if p_revision=0 then
    insert into public.our_letters(id,author,title,body,image,voice,sealed,opens_at,revision)
    values(p_id,p_member,p_title,p_body,p_image,p_voice,p_sealed,p_opens_at,1) on conflict do nothing;
  else
    update public.our_letters set title=p_title,body=p_body,image=p_image,voice=p_voice,
      cues=case when body=p_body and voice is not distinct from p_voice then cues end,
      sealed=p_sealed,opens_at=p_opens_at,revision=revision+1
    where id=p_id and author=p_member and revision=p_revision and not sealed;
  end if;
  return found;
end;
$$;

revoke all on function public.our_read_state(text),public.our_save_state(text,jsonb,integer),
  public.our_list_letters(text),public.our_open_letter(text,uuid),public.our_save_letter(text,uuid,text,text,text,boolean,timestamptz,integer,text)
  from public, anon, authenticated;
grant execute on function public.our_read_state(text),public.our_save_state(text,jsonb,integer),
  public.our_list_letters(text),public.our_open_letter(text,uuid),public.our_save_letter(text,uuid,text,text,text,boolean,timestamptz,integer,text)
  to service_role;
notify pgrst, 'reload schema';
commit;
