-- Cover every foreign key with a matching leftmost index. PostgreSQL does not
-- create these automatically; they protect joins and referential actions.
create index business_hours_location_business_idx
  on public.business_hours(location_id, business_id);
create index business_memberships_invited_by_idx
  on public.business_memberships(invited_by) where invited_by is not null;
create index catalog_categories_created_by_idx
  on public.catalog_categories(created_by) where created_by is not null;
create index catalog_categories_updated_by_idx
  on public.catalog_categories(updated_by) where updated_by is not null;
create index catalog_items_category_business_idx
  on public.catalog_items(category_id, business_id) where category_id is not null;
create index catalog_items_created_by_idx
  on public.catalog_items(created_by) where created_by is not null;
create index catalog_items_updated_by_idx
  on public.catalog_items(updated_by) where updated_by is not null;
create index catalog_variants_item_business_idx
  on public.catalog_variants(item_id, business_id);
create index customer_notes_customer_business_idx
  on public.customer_notes(customer_id, business_id);
create index customers_created_by_idx
  on public.customers(created_by) where created_by is not null;
create index inquiries_created_by_idx
  on public.inquiries(created_by) where created_by is not null;
create index inquiries_customer_business_idx
  on public.inquiries(customer_id, business_id);
create index inquiry_status_history_changed_by_idx
  on public.inquiry_status_history(changed_by) where changed_by is not null;
create index inquiry_status_history_inquiry_business_idx
  on public.inquiry_status_history(inquiry_id, business_id);
create index media_assets_created_by_idx
  on public.media_assets(created_by);
create index offer_applications_booking_business_idx
  on public.offer_applications(booking_id, business_id) where booking_id is not null;
create index offer_applications_inquiry_business_idx
  on public.offer_applications(inquiry_id, business_id) where inquiry_id is not null;
create index offer_applications_offer_business_idx
  on public.offer_applications(offer_id, business_id) where offer_id is not null;
create index offer_applications_order_business_idx
  on public.offer_applications(order_id, business_id) where order_id is not null;
create index offer_targets_catalog_item_business_idx
  on public.offer_targets(catalog_item_id, business_id) where catalog_item_id is not null;
create index offer_targets_category_business_idx
  on public.offer_targets(category_id, business_id) where category_id is not null;
create index offer_targets_offer_business_idx
  on public.offer_targets(offer_id, business_id);
create index offer_targets_room_type_business_idx
  on public.offer_targets(room_type_id, business_id) where room_type_id is not null;
create index offers_created_by_idx
  on public.offers(created_by) where created_by is not null;
create index offers_updated_by_idx
  on public.offers(updated_by) where updated_by is not null;
create index order_items_catalog_item_business_idx
  on public.order_items(catalog_item_id, business_id) where catalog_item_id is not null;
create index order_items_catalog_variant_business_idx
  on public.order_items(catalog_variant_id, business_id) where catalog_variant_id is not null;
create index order_items_order_business_idx
  on public.order_items(order_id, business_id);
create index order_status_history_changed_by_idx
  on public.order_status_history(changed_by) where changed_by is not null;
create index order_status_history_order_business_idx
  on public.order_status_history(order_id, business_id);
create index orders_created_by_idx
  on public.orders(created_by) where created_by is not null;
create index orders_customer_business_idx
  on public.orders(customer_id, business_id);
create index orders_inquiry_business_idx
  on public.orders(inquiry_id, business_id);
create index page_sections_updated_by_idx
  on public.page_sections(updated_by) where updated_by is not null;
create index publication_events_requested_by_idx
  on public.publication_events(requested_by);
create index seo_metadata_business_id_idx
  on public.seo_metadata(business_id) where business_id is not null;
create index site_settings_updated_by_idx
  on public.site_settings(updated_by) where updated_by is not null;
create index villa_booking_guests_booking_business_idx
  on public.villa_booking_guests(booking_id, business_id);
create index villa_booking_status_history_booking_business_idx
  on public.villa_booking_status_history(booking_id, business_id);
create index villa_booking_status_history_changed_by_idx
  on public.villa_booking_status_history(changed_by) where changed_by is not null;
create index villa_bookings_created_by_idx
  on public.villa_bookings(created_by) where created_by is not null;
create index villa_bookings_customer_business_idx
  on public.villa_bookings(customer_id, business_id);
create index villa_bookings_inquiry_business_idx
  on public.villa_bookings(inquiry_id, business_id);
create index villa_bookings_inventory_unit_business_idx
  on public.villa_bookings(inventory_unit_id, business_id) where inventory_unit_id is not null;
create index villa_bookings_room_type_business_idx
  on public.villa_bookings(room_type_id, business_id);
create index villa_inventory_blocks_created_by_idx
  on public.villa_inventory_blocks(created_by);
create index villa_inventory_blocks_unit_business_idx
  on public.villa_inventory_blocks(inventory_unit_id, business_id);
create index villa_inventory_reservations_block_business_idx
  on public.villa_inventory_reservations(block_id, business_id) where block_id is not null;
create index villa_inventory_reservations_booking_business_idx
  on public.villa_inventory_reservations(booking_id, business_id) where booking_id is not null;
create index villa_inventory_reservations_unit_business_idx
  on public.villa_inventory_reservations(inventory_unit_id, business_id);
create index villa_inventory_units_room_type_business_idx
  on public.villa_inventory_units(room_type_id, business_id);
create index villa_pricing_rules_room_type_business_idx
  on public.villa_pricing_rules(room_type_id, business_id) where room_type_id is not null;
create index villa_room_amenities_amenity_business_idx
  on public.villa_room_amenities(amenity_id, business_id);
create index villa_room_amenities_room_business_idx
  on public.villa_room_amenities(room_type_id, business_id);
create index villa_room_types_created_by_idx
  on public.villa_room_types(created_by) where created_by is not null;
create index villa_room_types_updated_by_idx
  on public.villa_room_types(updated_by) where updated_by is not null;

-- `FOR ALL` also creates a SELECT policy. Split write rules by operation so
-- reads evaluate a single permissive policy instead of two.
drop policy villa_units_write on public.villa_inventory_units;
create policy villa_units_insert on public.villa_inventory_units
for insert to authenticated with check (private.has_permission(business_id, 'bookings.write'));
create policy villa_units_update on public.villa_inventory_units
for update to authenticated
using (private.has_permission(business_id, 'bookings.write'))
with check (private.has_permission(business_id, 'bookings.write'));
create policy villa_units_delete on public.villa_inventory_units
for delete to authenticated using (private.has_permission(business_id, 'bookings.write'));

drop policy villa_amenities_write on public.villa_amenities;
create policy villa_amenities_insert on public.villa_amenities
for insert to authenticated with check (private.has_permission(business_id, 'catalog.write'));
create policy villa_amenities_update on public.villa_amenities
for update to authenticated
using (private.has_permission(business_id, 'catalog.write'))
with check (private.has_permission(business_id, 'catalog.write'));
create policy villa_amenities_delete on public.villa_amenities
for delete to authenticated using (private.has_permission(business_id, 'catalog.write'));

drop policy villa_room_amenities_write on public.villa_room_amenities;
create policy villa_room_amenities_insert on public.villa_room_amenities
for insert to authenticated with check (private.has_permission(business_id, 'catalog.write'));
create policy villa_room_amenities_update on public.villa_room_amenities
for update to authenticated
using (private.has_permission(business_id, 'catalog.write'))
with check (private.has_permission(business_id, 'catalog.write'));
create policy villa_room_amenities_delete on public.villa_room_amenities
for delete to authenticated using (private.has_permission(business_id, 'catalog.write'));

drop policy villa_pricing_rules_write on public.villa_pricing_rules;
create policy villa_pricing_rules_insert on public.villa_pricing_rules
for insert to authenticated with check (private.has_permission(business_id, 'bookings.write'));
create policy villa_pricing_rules_update on public.villa_pricing_rules
for update to authenticated
using (private.has_permission(business_id, 'bookings.write'))
with check (private.has_permission(business_id, 'bookings.write'));
create policy villa_pricing_rules_delete on public.villa_pricing_rules
for delete to authenticated using (private.has_permission(business_id, 'bookings.write'));

drop policy villa_booking_guests_write on public.villa_booking_guests;
create policy villa_booking_guests_insert on public.villa_booking_guests
for insert to authenticated with check (private.has_permission(business_id, 'bookings.write'));
create policy villa_booking_guests_update on public.villa_booking_guests
for update to authenticated
using (private.has_permission(business_id, 'bookings.write'))
with check (private.has_permission(business_id, 'bookings.write'));
create policy villa_booking_guests_delete on public.villa_booking_guests
for delete to authenticated using (private.has_permission(business_id, 'bookings.write'));

drop policy villa_blocks_write on public.villa_inventory_blocks;
create policy villa_blocks_insert on public.villa_inventory_blocks
for insert to authenticated with check (private.has_permission(business_id, 'bookings.write'));
create policy villa_blocks_update on public.villa_inventory_blocks
for update to authenticated
using (private.has_permission(business_id, 'bookings.write'))
with check (private.has_permission(business_id, 'bookings.write'));
create policy villa_blocks_delete on public.villa_inventory_blocks
for delete to authenticated using (private.has_permission(business_id, 'bookings.write'));

drop policy offers_admin_write on public.offers;
create policy offers_admin_insert on public.offers
for insert to authenticated with check (private.has_permission(business_id, 'offers.write'));
create policy offers_admin_update on public.offers
for update to authenticated
using (private.has_permission(business_id, 'offers.write'))
with check (private.has_permission(business_id, 'offers.write'));
create policy offers_admin_delete on public.offers
for delete to authenticated using (private.has_permission(business_id, 'offers.write'));

drop policy offer_targets_admin_write on public.offer_targets;
create policy offer_targets_admin_insert on public.offer_targets
for insert to authenticated with check (private.has_permission(business_id, 'offers.write'));
create policy offer_targets_admin_update on public.offer_targets
for update to authenticated
using (private.has_permission(business_id, 'offers.write'))
with check (private.has_permission(business_id, 'offers.write'));
create policy offer_targets_admin_delete on public.offer_targets
for delete to authenticated using (private.has_permission(business_id, 'offers.write'));

drop policy locations_admin_write on public.business_locations;
create policy locations_admin_insert on public.business_locations
for insert to authenticated with check (private.has_permission(business_id, 'content.write'));
create policy locations_admin_update on public.business_locations
for update to authenticated
using (private.has_permission(business_id, 'content.write'))
with check (private.has_permission(business_id, 'content.write'));
create policy locations_admin_delete on public.business_locations
for delete to authenticated using (private.has_permission(business_id, 'content.write'));

drop policy business_hours_admin_write on public.business_hours;
create policy business_hours_admin_insert on public.business_hours
for insert to authenticated with check (private.has_permission(business_id, 'content.write'));
create policy business_hours_admin_update on public.business_hours
for update to authenticated
using (private.has_permission(business_id, 'content.write'))
with check (private.has_permission(business_id, 'content.write'));
create policy business_hours_admin_delete on public.business_hours
for delete to authenticated using (private.has_permission(business_id, 'content.write'));

drop policy site_settings_admin_write on public.site_settings;
create policy site_settings_admin_insert on public.site_settings
for insert to authenticated with check (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.write'))
);
create policy site_settings_admin_update on public.site_settings
for update to authenticated
using (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.write'))
)
with check (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.write'))
);
create policy site_settings_admin_delete on public.site_settings
for delete to authenticated using (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.write'))
);

drop policy page_sections_admin_write on public.page_sections;
create policy page_sections_admin_insert on public.page_sections
for insert to authenticated with check (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.write'))
);
create policy page_sections_admin_update on public.page_sections
for update to authenticated
using (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.write'))
)
with check (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.write'))
);
create policy page_sections_admin_delete on public.page_sections
for delete to authenticated using (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.write'))
);

drop policy seo_admin_write on public.seo_metadata;
create policy seo_admin_insert on public.seo_metadata
for insert to authenticated with check (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.write'))
);
create policy seo_admin_update on public.seo_metadata
for update to authenticated
using (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.write'))
)
with check (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.write'))
);
create policy seo_admin_delete on public.seo_metadata
for delete to authenticated using (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'content.write'))
);

drop policy media_assets_admin_write on public.media_assets;
create policy media_assets_admin_insert on public.media_assets
for insert to authenticated with check (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'media.write'))
);
create policy media_assets_admin_update on public.media_assets
for update to authenticated
using (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'media.write'))
)
with check (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'media.write'))
);
create policy media_assets_admin_delete on public.media_assets
for delete to authenticated using (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'media.write'))
);

drop policy media_references_admin_write on public.media_references;
create policy media_references_admin_insert on public.media_references
for insert to authenticated with check (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'media.write'))
);
create policy media_references_admin_update on public.media_references
for update to authenticated
using (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'media.write'))
)
with check (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'media.write'))
);
create policy media_references_admin_delete on public.media_references
for delete to authenticated using (
  private.is_super_admin()
  or (business_id is not null and private.has_permission(business_id, 'media.write'))
);

create policy idempotency_keys_browser_deny on public.idempotency_keys
as restrictive for all to anon, authenticated
using (false)
with check (false);
