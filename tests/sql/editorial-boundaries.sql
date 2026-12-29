-- Run only against a disposable database with Supabase schemas and all migrations.
begin;

create function pg_temp.assert_true(ok boolean, message text)
returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception '%', message; end if;
end;
$$;

create function pg_temp.expect_state(command text, expected text)
returns void language plpgsql as $$
begin
  execute command;
  raise exception 'Expected SQLSTATE %', expected;
exception when others then
  if sqlstate <> expected then raise; end if;
end;
$$;

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'food-editor@example.test'),
  ('a0000000-0000-4000-8000-000000000002', 'villa-viewer@example.test'),
  ('a0000000-0000-4000-8000-000000000003', 'editorial-owner@example.test');
insert into public.business_memberships (user_id, business_id, role_id, status)
select 'a0000000-0000-4000-8000-000000000001'::uuid, b.id, r.id, 'active'
from public.businesses b, public.roles r where b.code = 'restaurant' and r.code = 'content_editor'
union all
select 'a0000000-0000-4000-8000-000000000002'::uuid, b.id, r.id, 'active'
from public.businesses b, public.roles r where b.code = 'villa' and r.code = 'viewer'
union all
select 'a0000000-0000-4000-8000-000000000003'::uuid, null, r.id, 'active'
from public.roles r where r.code = 'super_admin';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","aal":"aal1"}', true);

insert into public.catalog_items (business_id, item_type, slug, name, regular_price)
select id, 'restaurant_item', 'editorial-test-draft', 'Test draft', 1
from public.businesses where code = 'restaurant';

insert into public.page_sections (business_id, page_key, section_key, section_type, draft_content)
select id, 'business-editorial', 'editor-test-package', 'feature_grid',
  '{"kind":"packages","title":"Test package","images":[]}'
from public.businesses where code = 'restaurant';

select pg_temp.expect_state($case$
  insert into public.villa_room_types
    (business_id, slug, name, regular_nightly_rate, max_guests, max_adults)
  select id, 'wrong-workspace', 'Cross-workspace room', 1, 2, 2
  from public.businesses where code = 'villa'
$case$, '42501');

select pg_temp.expect_state($case$
  insert into public.catalog_items (business_id, item_type, slug, name, regular_price)
  select id, 'cosmetics_product', 'wrong-kind', 'Wrong catalogue', 1
  from public.businesses where code = 'restaurant'
$case$, '23514');

select pg_temp.expect_state($case$
  update public.catalog_items set editorial_images = '[{},{},{},{}]'
  where slug = 'editorial-test-draft'
$case$, '23514');

select pg_temp.expect_state($case$
  update public.catalog_items
  set publication_status = 'published', editorial_images = jsonb_build_array(jsonb_build_object(
    'alt','Private draft', 'bucket','yellow-girl-drafts',
    'width',800,'height',600,'bytes',4000,
    'path',business_id::text || '/a0000000-0000-4000-8000-000000000000/1/main.webp'
  ))
  where slug = 'editorial-test-draft'
$case$, '23514');

select pg_temp.expect_state($case$
  update public.catalog_items set editorial_images = jsonb_build_array(jsonb_build_object(
    'alt','Foreign asset', 'bucket','yellow-girl-public',
    'width',800,'height',600,'bytes',4000,
    'path','a0000000-0000-4000-8000-000000000004/a0000000-0000-4000-8000-000000000000/1/main.webp'
  ))
  where slug = 'editorial-test-draft'
$case$, '23514');

update public.page_sections
set publication_status = 'published', published_content = draft_content, published_revision = revision
where section_key = 'editor-test-package';

update public.page_sections
set revision = revision + 1, draft_content = draft_content || '{"title":"Unpublished edit"}'
where section_key = 'editor-test-package';

-- A draft package may select a draft dish. Publishing checks its status again.
insert into public.page_sections(business_id,page_key,section_key,section_type,draft_content)
select business_id,'business-editorial','test-inclusions','feature_grid',jsonb_build_object(
  'kind','packages','title','Test contents','images','[]'::jsonb,
  'contents',jsonb_build_array(jsonb_build_object('id',id,'quantity',2)))
from public.catalog_items where slug='editorial-test-draft';
select pg_temp.expect_state($case$
  update public.page_sections set publication_status='published',published_content=draft_content,published_revision=revision where section_key='test-inclusions'
$case$,'23514');
select pg_temp.expect_state($case$
  update public.page_sections set draft_content=jsonb_set(draft_content,'{contents,0,quantity}','0') where section_key='test-inclusions'
$case$,'23514');
select pg_temp.expect_state($case$
  update public.page_sections set draft_content=jsonb_set(draft_content,'{contents}',(draft_content->'contents')||(draft_content->'contents')) where section_key='test-inclusions'
$case$,'23514');

-- The content editor can save the full gallery and hero, within per-kind limits.
insert into public.page_sections (business_id, page_key, section_key, section_type,draft_content)
select b.id,'business-editorial','test-'||kind,kind,jsonb_build_object(
  'kind',kind,'title','Media test','images',(select jsonb_agg(jsonb_build_object(
    'alt','Test image '||n,'bucket','yellow-girl-public','width',800,'height',600,'bytes',4000,
    'path',b.id::text||'/'||gen_random_uuid()::text||'/1/main.webp'
  )) from generate_series(1,maximum) n))
from public.businesses b cross join (values ('gallery',20),('hero',3)) limits(kind,maximum)
where b.code='restaurant';
update public.page_sections set publication_status='published',published_content=draft_content,published_revision=revision
where section_key in ('test-gallery','test-hero');
select pg_temp.expect_state($case$
  update public.page_sections set draft_content=jsonb_set(draft_content,'{images}',(draft_content->'images')||(draft_content->'images'->0)) where section_key='test-gallery'
$case$, '23514');
select pg_temp.expect_state($case$
  update public.page_sections set draft_content=jsonb_set(draft_content,'{images}',(draft_content->'images')||(draft_content->'images'->0)) where section_key='test-hero'
$case$, '23514');

insert into storage.objects (bucket_id, name)
select 'yellow-girl-drafts', id::text || '/a0000000-0000-4000-8000-000000000000/1/main.webp'
from public.businesses where code = 'restaurant';

select pg_temp.expect_state($case$
  insert into storage.objects (bucket_id, name)
  select 'yellow-girl-drafts', id::text || '/a0000000-0000-4000-8000-000000000000/1/main.webp'
  from public.businesses where code = 'villa'
$case$, '42501');

set local role anon;
select pg_temp.assert_true(
  (select count(id) from public.catalog_items where slug = 'editorial-test-draft') = 0,
  'Anonymous users can see a draft catalogue item'
);
select pg_temp.assert_true(
  (select published_content->>'title' from public.page_sections where section_key = 'editor-test-package') = 'Test package',
  'Published CMS snapshot changed when saving the draft'
);
select pg_temp.expect_state('select draft_content from public.page_sections', '42501');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000002","aal":"aal1"}', true);
select pg_temp.assert_true(
  (select count(*) from storage.objects where bucket_id = 'yellow-girl-drafts') = 0,
  'A Villa viewer can see Food Hut draft images'
);
select pg_temp.expect_state($case$
  insert into public.villa_room_types
    (business_id, slug, name, regular_nightly_rate, max_guests, max_adults)
  select id, 'viewer-write', 'Viewer room', 1, 2, 2
  from public.businesses where code = 'villa'
$case$, '42501');

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","aal":"aal1","app_metadata":{"must_change_password":true}}', true);
select pg_temp.expect_state($case$
  insert into public.catalog_items (business_id, item_type, slug, name, regular_price)
  select id, 'restaurant_item', 'temporary-password', 'Test draft', 1
  from public.businesses where code = 'restaurant'
$case$, '42501');

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000003","aal":"aal1","app_metadata":{"must_change_password":true}}', true);
select pg_temp.expect_state($case$
  insert into public.villa_room_types
    (business_id, slug, name, regular_nightly_rate, max_guests, max_adults)
  select id, 'owner-temporary-password', 'Test room', 1, 2, 2
  from public.businesses where code = 'villa'
$case$, '42501');

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000003","aal":"aal1"}', true);
insert into public.villa_room_types
  (business_id, slug, name, regular_nightly_rate, max_guests, max_adults, publication_status)
select id, 'owner-write', 'Test room', 1, 2, 2, 'published'
from public.businesses where code = 'villa';

set local role anon;
select pg_temp.assert_true(
  (select count(id) from public.villa_room_types where slug = 'owner-write' and editorial_images = '[]') = 1,
  'Anonymous users cannot see the published room and its allowed media projection'
);

rollback;
