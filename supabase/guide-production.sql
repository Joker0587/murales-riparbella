-- V3.1 live release. Apply only to the configured Riparbella Supabase project.
-- Separate publication/drafts/history/allowlist and new uploads; legacy objects stay immutable.
begin;
lock table public.guide31_content in share mode;
do $$ begin
 if not exists(select 1 from public.guide31_content where id=1 and revision=1
   and changes #>> '{placesToEat,Osteria in Cantina,name}'='Papero in Cantina')
 then raise exception 'Approved preview revision changed; review before seeding'; end if;
 if (select count(*) from public.guide_editors)<>1 then raise exception 'Review editor allowlist'; end if;
end $$;

create schema guide31live_internal;
revoke all on schema guide31live_internal from public,anon,authenticated;
grant usage on schema guide31live_internal to anon,authenticated;

create table public.guide31live_editors (
 user_id uuid primary key references auth.users(id) on delete cascade
);
insert into public.guide31live_editors select user_id from public.guide_editors;
alter table public.guide31live_editors enable row level security;
revoke all on public.guide31live_editors from public,anon,authenticated;
grant select on public.guide31live_editors to authenticated;
create policy guide31live_editor_self on public.guide31live_editors for select to authenticated using(user_id=(select auth.uid()));

create table public.guide31live_content (
 id integer primary key check(id=1), revision integer not null check(revision>=0),
 changes jsonb not null check(jsonb_typeof(changes)='object' and octet_length(changes::text)<1000000)
);
insert into public.guide31live_content select id,0,changes from public.guide31_content where id=1;
create table public.guide31live_draft (
 id integer primary key check(id=1), version integer not null default 0 check(version>=0),
 base_revision integer not null check(base_revision>=0),
 changes jsonb not null check(jsonb_typeof(changes)='object' and octet_length(changes::text)<1000000),
 updated_at timestamptz not null default now()
);
insert into public.guide31live_draft(id,base_revision,changes) select id,revision,changes from public.guide31live_content;
create table public.guide31live_history (
 revision integer primary key check(revision>=0), changes jsonb not null, published_at timestamptz not null default now()
);
insert into public.guide31live_history(revision,changes) select revision,changes from public.guide31live_content;

-- Existing released files are never copied via storage metadata or overwritten.
-- Only this initial, approved set can be reused by production.
create table guide31live_internal.legacy_media(name text primary key);
insert into guide31live_internal.legacy_media(name)
select o.name from storage.objects o cross join public.guide31live_content c
where o.bucket_id='guide31-media' and (
 jsonb_path_exists(c.changes,'$.**.image ? (@ == $url)',jsonb_build_object('url','/api/guide-media?path='||o.name)) or
 jsonb_path_exists(c.changes,'$.**.audioIt ? (@ == $url)',jsonb_build_object('url','/api/guide-media?path='||o.name)) or
 jsonb_path_exists(c.changes,'$.**.audioEn ? (@ == $url)',jsonb_build_object('url','/api/guide-media?path='||o.name))
);
do $$ begin
 if (select count(*) from guide31live_internal.legacy_media)<>1 then raise exception 'Review migrated media before release'; end if;
end $$;
revoke all on guide31live_internal.legacy_media from public,anon,authenticated;
grant select on guide31live_internal.legacy_media to anon,authenticated;

alter table public.guide31live_content enable row level security;
alter table public.guide31live_draft enable row level security;
alter table public.guide31live_history enable row level security;
revoke all on public.guide31live_content,public.guide31live_draft,public.guide31live_history from public,anon,authenticated;
grant select on public.guide31live_content to anon,authenticated;
grant select on public.guide31live_draft,public.guide31live_history to authenticated;
grant update(changes,version,base_revision) on public.guide31live_draft to authenticated;
create policy guide31live_read on public.guide31live_content for select to anon,authenticated using(true);
create policy guide31live_draft_read on public.guide31live_draft for select to authenticated
 using(exists(select 1 from public.guide31live_editors where user_id=(select auth.uid())));
create policy guide31live_draft_update on public.guide31live_draft for update to authenticated
 using(exists(select 1 from public.guide31live_editors where user_id=(select auth.uid())))
 with check(exists(select 1 from public.guide31live_editors where user_id=(select auth.uid())));
create policy guide31live_history_read on public.guide31live_history for select to authenticated
 using(exists(select 1 from public.guide31live_editors where user_id=(select auth.uid())));

create function guide31live_internal.check_draft() returns trigger language plpgsql set search_path='' as $$
begin
 if new.version<>old.version+1 then raise exception 'Draft conflict'; end if;
 new.updated_at=now();
 return new;
end; $$;
revoke all on function guide31live_internal.check_draft() from public,anon,authenticated;
create trigger guide31live_draft_version before update on public.guide31live_draft for each row execute function guide31live_internal.check_draft();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('guide31live-media','guide31live-media',false,4000000,array['image/jpeg','image/png','image/webp','audio/mpeg']);
create policy guide31live_media_editor_read on storage.objects for select to authenticated
 using(bucket_id='guide31live-media' and exists(select 1 from public.guide31live_editors where user_id=(select auth.uid())));
create policy guide31live_media_editor_insert on storage.objects for insert to authenticated
 with check(bucket_id='guide31live-media' and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|mp3)$'
 and exists(select 1 from public.guide31live_editors where user_id=(select auth.uid())));
create policy guide31live_media_legacy_editor on storage.objects for select to authenticated
 using(bucket_id='guide31-media' and exists(select 1 from guide31live_internal.legacy_media l where l.name=storage.objects.name)
 and exists(select 1 from public.guide31live_editors where user_id=(select auth.uid())));

-- RLS authorizes live media only when referenced in live published content, even
-- if a migrated photo is subsequently removed from the preview catalogue.
create policy guide31live_media_read on storage.objects for select to anon,authenticated
 using((bucket_id='guide31live-media' or (bucket_id='guide31-media' and exists(select 1 from guide31live_internal.legacy_media l where l.name=storage.objects.name))) and exists(
 select 1 from public.guide31live_content c where
 jsonb_path_exists(c.changes,'$.**.image ? (@ == $url)',jsonb_build_object('url','/api/guide-media?path='||storage.objects.name)) or
 jsonb_path_exists(c.changes,'$.**.audioIt ? (@ == $url)',jsonb_build_object('url','/api/guide-media?path='||storage.objects.name)) or
 jsonb_path_exists(c.changes,'$.**.audioEn ? (@ == $url)',jsonb_build_object('url','/api/guide-media?path='||storage.objects.name))
 ));

-- Privileged implementation stays in the non-exposed schema. The caller must
-- be a live editor; no direct API UPDATE privilege on public content/history.
create function guide31live_internal.publish(expected_revision integer,expected_version integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.guide31live_draft%rowtype; c public.guide31live_content%rowtype;
begin
 if not exists(select 1 from public.guide31live_editors where user_id=(select auth.uid())) then raise exception 'Forbidden'; end if;
 select * into d from public.guide31live_draft where id=1 for update;
 select * into c from public.guide31live_content where id=1 for update;
 if d.version is distinct from expected_version or d.base_revision is distinct from expected_revision or c.revision is distinct from expected_revision then raise exception 'Revision conflict'; end if;
 if d.changes=c.changes then raise exception 'No changes'; end if;
 if exists(
   select 1 from (
     select jsonb_path_query(d.changes,'$.**.image') as v
     union select jsonb_path_query(d.changes,'$.**.audioIt')
     union select jsonb_path_query(d.changes,'$.**.audioEn')
   ) media where (media.v #>> '{}') like '/api/guide-media?path=%'
   and not exists(select 1 from storage.objects o where
     (o.bucket_id='guide31live-media' or (o.bucket_id='guide31-media' and exists(select 1 from guide31live_internal.legacy_media l where l.name=o.name)))
     and '/api/guide-media?path='||o.name=(media.v #>> '{}'))
 ) then raise exception 'Missing or non-production media'; end if;
 update public.guide31live_content set changes=d.changes,revision=c.revision+1 where id=1 returning * into c;
 insert into public.guide31live_history(revision,changes) values(c.revision,c.changes);
 update public.guide31live_draft set base_revision=c.revision,version=d.version+1 where id=1 returning * into d;
 return jsonb_build_object('published',to_jsonb(c),'draft',to_jsonb(d));
end; $$;
revoke all on function guide31live_internal.publish(integer,integer) from public,anon,authenticated;
grant execute on function guide31live_internal.publish(integer,integer) to authenticated;
create function public.guide31live_publish(expected_revision integer,expected_version integer)
returns jsonb language sql security invoker set search_path='' as $$
 select guide31live_internal.publish(expected_revision,expected_version);
$$;
revoke all on function public.guide31live_publish(integer,integer) from public,anon,authenticated;
grant execute on function public.guide31live_publish(integer,integer) to authenticated;
commit;
