-- Store ordered attachment metadata beside the record it belongs to. Existing
-- records start with empty galleries and keep their existing publication state.
create function private.valid_editorial_images(
  images jsonb, business uuid, maximum integer, require_public boolean
)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  image jsonb;
begin
  if images is null or jsonb_typeof(images) <> 'array' then
    return false;
  end if;
  if jsonb_array_length(images) > maximum then
    return false;
  end if;
  for image in select value from jsonb_array_elements(images) loop
    if jsonb_typeof(image) is distinct from 'object' or not coalesce(
      business is not null
      and image->>'bucket' in ('yellow-girl-public', 'yellow-girl-drafts')
      and (not require_public or image->>'bucket' = 'yellow-girl-public')
      and image->>'path' ~ ('^' || business::text || '/[0-9a-f-]{36}/1/main[.](webp|jpg)$')
      and jsonb_typeof(image->'alt') = 'string'
      and char_length(trim(image->>'alt')) between 1 and 300
      and image->>'width' ~ '^[0-9]{1,4}$'
      and image->>'height' ~ '^[0-9]{1,4}$'
      and image->>'bytes' ~ '^[0-9]{1,6}$', false
    ) then
      return false;
    end if;
    if (image->>'width')::integer not between 1 and 1600
      or (image->>'height')::integer not between 1 and 1600
      or (image->>'bytes')::integer not between 1 and 225280 then
      return false;
    end if;
  end loop;
  return true;
end;
$$;
revoke all on function private.valid_editorial_images(jsonb, uuid, integer, boolean) from public;
grant execute on function private.valid_editorial_images(jsonb, uuid, integer, boolean)
  to authenticated, service_role;

alter table public.catalog_items add column editorial_images jsonb not null default '[]';
alter table public.catalog_items add constraint catalog_editorial_images_check
  check (private.valid_editorial_images(editorial_images, business_id, 3, publication_status = 'published'));

alter table public.villa_room_types add column editorial_images jsonb not null default '[]';
alter table public.villa_room_types add column amenities text check (char_length(amenities) <= 1600);
alter table public.villa_room_types add constraint villa_editorial_images_check
  check (private.valid_editorial_images(editorial_images, business_id, 6, publication_status = 'published'));

alter table public.offers add column editorial_images jsonb not null default '[]';
alter table public.offers add constraint offer_editorial_images_check
  check (private.valid_editorial_images(editorial_images, business_id, 6, publication_status = 'published'));

grant select (editorial_images) on public.catalog_items, public.villa_room_types, public.offers to anon;
grant select (amenities) on public.villa_room_types to anon;

-- Packages, bundles, events and editorial pages reuse the CMS draft and published snapshots.
create function private.valid_business_editorial(content jsonb, business uuid, require_public boolean)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    jsonb_typeof(content) = 'object'
    and content->>'kind' in ('packages', 'events', 'bundles', 'hero', 'gallery', 'about', 'facilities')
    and char_length(trim(content->>'title')) between 2 and 160
    and char_length(coalesce(content->>'description', '')) <= 6000
    and private.valid_editorial_images(content->'images', business,
      case when content->>'kind' in ('hero', 'about', 'facilities') then 1 else 6 end, require_public),
    false
  );
$$;
revoke all on function private.valid_business_editorial(jsonb, uuid, boolean) from public;
grant execute on function private.valid_business_editorial(jsonb, uuid, boolean) to authenticated, service_role;

alter table public.page_sections add constraint business_editorial_snapshot_check
  check (page_key <> 'business-editorial' or (
    business_id is not null
    and private.valid_business_editorial(draft_content, business_id, false)
    and (
      (published_content is null and publication_status <> 'published')
      or private.valid_business_editorial(published_content, business_id, true)
    )
  ));

-- Reject invalid cross-workspace record types even when using the Data API.
create function private.check_editorial_business()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  code text;
  kind text;
  maximum integer;
begin
  if tg_table_name = 'page_sections' then
    if new.page_key <> 'business-editorial' then
      return new;
    end if;
    kind := new.draft_content->>'kind';
  elsif tg_table_name = 'catalog_items' then
    kind := new.item_type;
  elsif tg_table_name = 'offers' then
    kind := 'offers';
  else
    kind := 'room';
  end if;

  select b.code into code from public.businesses b where b.id = new.business_id;
  maximum := case code when 'villa' then 6 when 'cosmetics' then 3 else 1 end;
  if (kind = 'restaurant_item' and code <> 'restaurant')
    or (kind in ('cosmetics_product', 'bundles') and code <> 'cosmetics')
    or (kind in ('room', 'facilities') and code <> 'villa')
    or (kind = 'events' and code = 'cosmetics')
  then
    raise exception 'Content type is unavailable in this workspace' using errcode = '23514';
  end if;

  if tg_table_name = 'page_sections' then
    if new.published_content is not null and (new.published_content->>'kind') is distinct from kind then
      raise exception 'Invalid published content' using errcode = '23514';
    end if;
    if kind = 'gallery' and code = 'restaurant' then
      maximum := 3;
    end if;
    if (
      jsonb_array_length(new.draft_content->'images') > maximum
      or jsonb_array_length(new.published_content->'images') > maximum
    )
    then
      raise exception 'Invalid published content' using errcode = '23514';
    end if;
  end if;
  if tg_table_name = 'offers' then
    if jsonb_array_length(new.editorial_images) > maximum then
      raise exception 'Too many images for this offer' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.check_editorial_business() from public, anon, authenticated;

create trigger check_catalog_editorial_business before insert or update of business_id, item_type
  on public.catalog_items for each row execute function private.check_editorial_business();
create trigger check_room_editorial_business before insert or update of business_id
  on public.villa_room_types for each row execute function private.check_editorial_business();
create trigger check_offer_editorial_business before insert or update of business_id, editorial_images
  on public.offers for each row execute function private.check_editorial_business();
create trigger check_page_editorial_business before insert or update of business_id, page_key, draft_content, published_content
  on public.page_sections for each row execute function private.check_editorial_business();

create function private.editorial_session_ready()
returns boolean
language sql
stable
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and coalesce((select auth.jwt())->'app_metadata'->>'must_change_password', '') <> 'true'
    and (not (select private.is_super_admin()) or (select auth.jwt())->>'aal' = 'aal2');
$$;

-- Scoped metadata access allows the Storage API to clean up failed editor uploads.
create policy storage_editorial_public_admin_read on storage.objects
for select to authenticated using (
  bucket_id = 'yellow-girl-public'
  and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/1/main[.](webp|jpg)$'
  and private.has_permission(private.storage_business_id(name), 'media.write')
);
revoke all on function private.editorial_session_ready() from public, anon;
grant execute on function private.editorial_session_ready() to authenticated, service_role;

-- These constraints compose with the existing permissive business write policies.
do $$
declare
  target regclass;
begin
  foreach target in array array[
    'public.catalog_items'::regclass, 'public.catalog_categories'::regclass, 'public.villa_room_types'::regclass,
    'public.offers'::regclass, 'public.business_locations'::regclass,
    'public.page_sections'::regclass
  ] loop
    execute format('create policy editorial_session_insert on %s as restrictive for insert to authenticated
      with check ((select private.editorial_session_ready()) and (
        publication_status <> ''published'' or
        private.has_permission(business_id, ''content.publish'')
      ))', target);
    execute format('create policy editorial_session_update on %s as restrictive for update to authenticated
      using ((select private.editorial_session_ready()) and (
        publication_status <> ''published'' or
        private.has_permission(business_id, ''content.publish'')
      )) with check ((select private.editorial_session_ready()) and (
        publication_status <> ''published'' or
        private.has_permission(business_id, ''content.publish'')
      ))', target);
    execute format('create policy editorial_session_delete on %s as restrictive for delete to authenticated
      using ((select private.editorial_session_ready()) and (
        publication_status <> ''published'' or
        private.has_permission(business_id, ''content.publish'')
      ))', target);
  end loop;
end;
$$;

