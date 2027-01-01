begin;
create table public.guide_editors (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table public.guide_content (
  id integer primary key check (id = 1),
  revision integer not null default 0 check (revision >= 0),
  changes jsonb not null default '{}' check (
    jsonb_typeof(changes) = 'object' and octet_length(changes::text) < 1000000
  )
);
insert into public.guide_content(id) values (1);
alter table public.guide_editors enable row level security;
alter table public.guide_content enable row level security;
revoke all on public.guide_editors, public.guide_content from public, anon, authenticated;
grant select on public.guide_editors to authenticated;
grant select on public.guide_content to anon, authenticated;
grant update (changes, revision) on public.guide_content to authenticated;
create policy own_membership on public.guide_editors for select to authenticated
  using (user_id = (select auth.uid()));
create policy public_guide on public.guide_content for select to anon, authenticated using (true);
create policy editor_publish on public.guide_content for update to authenticated
  using (exists (select 1 from public.guide_editors where user_id = (select auth.uid())))
  with check (exists (select 1 from public.guide_editors where user_id = (select auth.uid())));
create function public.guide_check_revision() returns trigger language plpgsql
set search_path = '' as $$
begin
  if new.revision <> old.revision + 1 then raise exception 'Invalid revision'; end if;
  return new;
end;
$$;
create trigger guide_revision before update on public.guide_content
  for each row execute function public.guide_check_revision();
commit;

