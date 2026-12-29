create or replace function private.valid_business_editorial(content jsonb, business uuid, require_public boolean)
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
      case content->>'kind' when 'hero' then 3 when 'gallery' then 20 when 'about' then 1 when 'facilities' then 1 else 6 end, require_public),
    false
  );
$$;

-- Check membership in the business catalogue at the same time as the snapshot write.
-- Legacy editorial snapshots contain only free-text inclusions.
create function private.check_package_contents(
  lines jsonb, business uuid, rooms boolean, publishing boolean
) returns void language plpgsql security invoker set search_path = '' as $$
declare matched integer;
begin
  if lines is null then return; end if;
  if jsonb_typeof(lines) <> 'array' or jsonb_array_length(lines) > 50 then
    raise exception 'Invalid package contents' using errcode='23514';
  end if;
  if exists (select from jsonb_array_elements(lines) line where
     jsonb_typeof(line) is distinct from 'object'
     or not coalesce(line->>'id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
       and jsonb_typeof(line->'quantity')='number' and line->>'quantity' ~ '^[1-9][0-9]{0,2}$',false)) then
    raise exception 'Invalid package inclusion' using errcode='23514';
  end if;
  if rooms then
    select count(*) into matched from public.villa_room_types r
      where r.business_id=business and r.publication_status<>'archived'
      and (not publishing or r.publication_status='published')
      and r.id in (select (line->>'id')::uuid from jsonb_array_elements(lines) line);
  else
    select count(*) into matched from public.catalog_items i
      where i.business_id=business and i.publication_status<>'archived'
      and (not publishing or i.publication_status='published')
      and i.id in (select (line->>'id')::uuid from jsonb_array_elements(lines) line);
  end if;
  if matched <> jsonb_array_length(lines) then
    raise exception 'Check package inclusions and publication status' using errcode='23514';
  end if;
end;
$$;
revoke all on function private.check_package_contents(jsonb,uuid,boolean,boolean) from public;
grant execute on function private.check_package_contents(jsonb,uuid,boolean,boolean) to authenticated,service_role;

create or replace function private.check_editorial_business()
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
    if kind in ('packages','bundles') then
      if tg_op = 'INSERT' or new.draft_content is distinct from old.draft_content then
        perform private.check_package_contents(new.draft_content->'contents',new.business_id,code='villa',false);
      end if;
      if new.publication_status='published' and
        (tg_op='INSERT' or new.published_content is distinct from old.published_content
         or new.published_revision is distinct from old.published_revision or old.publication_status<>'published') then
        perform private.check_package_contents(new.published_content->'contents',new.business_id,code='villa',true);
      end if;
    end if;
    if kind = 'gallery' then
      maximum := 20;
    elsif kind = 'hero' then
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
