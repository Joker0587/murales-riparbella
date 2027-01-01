-- V3.1 preview only. Isolated tables and bucket; existing V3.0.2 rows are not changed.
begin;
create table public.guide31_content (
 id integer primary key check(id=1), revision integer not null check(revision>=0),
 changes jsonb not null check(jsonb_typeof(changes)='object' and octet_length(changes::text)<1000000)
);
insert into public.guide31_content select id,0,changes from public.guide_content where id=1;
create table public.guide31_draft (
 id integer primary key check(id=1), version integer not null default 0 check(version>=0),
 base_revision integer not null check(base_revision>=0),
 changes jsonb not null check(jsonb_typeof(changes)='object' and octet_length(changes::text)<1000000),
 updated_at timestamptz not null default now()
);
insert into public.guide31_draft(id,base_revision,changes) select id,revision,changes from public.guide31_content;
create table public.guide31_history (
 revision integer primary key check(revision>=0), changes jsonb not null,
 published_at timestamptz not null default now()
);
insert into public.guide31_history(revision,changes) select revision,changes from public.guide31_content;
alter table public.guide31_content enable row level security;
alter table public.guide31_draft enable row level security;
alter table public.guide31_history enable row level security;
revoke all on public.guide31_content,public.guide31_draft,public.guide31_history from public,anon,authenticated;
grant select on public.guide31_content to anon,authenticated;
grant update(changes,revision) on public.guide31_content to authenticated;
grant select on public.guide31_draft,public.guide31_history to authenticated;
grant update(changes,version,base_revision) on public.guide31_draft to authenticated;
create policy guide31_read on public.guide31_content for select to anon,authenticated using(true);
create policy guide31_publish on public.guide31_content for update to authenticated
 using(exists(select 1 from public.guide_editors where user_id=(select auth.uid())))
 with check(exists(select 1 from public.guide_editors where user_id=(select auth.uid())));
create policy guide31_draft_read on public.guide31_draft for select to authenticated
 using(exists(select 1 from public.guide_editors where user_id=(select auth.uid())));
create policy guide31_draft_update on public.guide31_draft for update to authenticated
 using(exists(select 1 from public.guide_editors where user_id=(select auth.uid())))
 with check(exists(select 1 from public.guide_editors where user_id=(select auth.uid())));
create policy guide31_history_read on public.guide31_history for select to authenticated
 using(exists(select 1 from public.guide_editors where user_id=(select auth.uid())));

create schema guide31_internal;
revoke all on schema guide31_internal from public,anon,authenticated;
-- Trigger-only helper; not exposed as an RPC. History is append-only for editors.
create function guide31_internal.archive_revision() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.revision<>old.revision+1 then raise exception 'Revision conflict'; end if;
 if exists(
   select 1 from (
     select jsonb_path_query(new.changes,'$.**.image') as v
     union select jsonb_path_query(new.changes,'$.**.audioIt')
     union select jsonb_path_query(new.changes,'$.**.audioEn')
   ) media where (media.v #>> '{}') like '/api/guide-media?path=%'
   and not exists(select 1 from storage.objects o where o.bucket_id='guide31-media' and '/api/guide-media?path='||o.name=(media.v #>> '{}'))
 ) then raise exception 'Missing media'; end if;
 insert into public.guide31_history(revision,changes) values(new.revision,new.changes);
 return new;
end; $$;
revoke all on function guide31_internal.archive_revision() from public,anon,authenticated;
create trigger guide31_revision before update on public.guide31_content for each row execute function guide31_internal.archive_revision();
create function guide31_internal.check_draft() returns trigger language plpgsql set search_path='' as $$
begin
 if new.version<>old.version+1 then raise exception 'Draft conflict'; end if;
 new.updated_at=now();
 return new;
end; $$;
revoke all on function guide31_internal.check_draft() from public,anon,authenticated;
create trigger guide31_draft_version before update on public.guide31_draft for each row execute function guide31_internal.check_draft();

-- Atomic publication: both the saved draft and the public revision must match.
create function public.guide31_publish(expected_revision integer,expected_version integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare d public.guide31_draft%rowtype; c public.guide31_content%rowtype;
begin
 if not exists(select 1 from public.guide_editors where user_id=(select auth.uid())) then raise exception 'Forbidden'; end if;
 select * into d from public.guide31_draft where id=1 for update;
 select * into c from public.guide31_content where id=1 for update;
 if d.version is distinct from expected_version or d.base_revision is distinct from expected_revision or c.revision is distinct from expected_revision then raise exception 'Revision conflict'; end if;
 if d.changes=c.changes then raise exception 'No changes'; end if;
 update public.guide31_content set changes=d.changes,revision=c.revision+1 where id=1 returning * into c;
 update public.guide31_draft set base_revision=c.revision,version=d.version+1 where id=1 returning * into d;
 return jsonb_build_object('published',to_jsonb(c),'draft',to_jsonb(d));
end; $$;
revoke all on function public.guide31_publish(integer,integer) from public,anon,authenticated;
grant execute on function public.guide31_publish(integer,integer) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('guide31-media','guide31-media',false,4000000,array['image/jpeg','image/png','image/webp','audio/mpeg']);
create policy guide31_media_editor_read on storage.objects for select to authenticated
 using(bucket_id='guide31-media' and exists(select 1 from public.guide_editors where user_id=(select auth.uid())));
create policy guide31_media_editor_insert on storage.objects for insert to authenticated
 with check(bucket_id='guide31-media' and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|mp3)$'
 and exists(select 1 from public.guide_editors where user_id=(select auth.uid())));
-- Anonymous access is restricted to files referenced by the CURRENT published snapshot.
-- No update or delete policy: URLs are immutable and revisions remain recoverable.
create policy guide31_media_published_read on storage.objects for select to anon,authenticated
 using(bucket_id='guide31-media' and exists(
 select 1 from public.guide31_content c where
 jsonb_path_exists(c.changes,'$.**.image ? (@ == $url)',jsonb_build_object('url','/api/guide-media?path='||storage.objects.name)) or
 jsonb_path_exists(c.changes,'$.**.audioIt ? (@ == $url)',jsonb_build_object('url','/api/guide-media?path='||storage.objects.name)) or
 jsonb_path_exists(c.changes,'$.**.audioEn ? (@ == $url)',jsonb_build_object('url','/api/guide-media?path='||storage.objects.name))
 ));
commit;
