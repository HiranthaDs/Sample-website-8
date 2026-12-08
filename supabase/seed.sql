-- Development-only sample content. Every record in this file is a non-production
-- fixture and must be replaced with owner-approved business data before launch.

do $$
declare
  restaurant_id uuid := (select id from public.businesses where code = 'restaurant');
  villa_id uuid := (select id from public.businesses where code = 'villa');
  cosmetics_id uuid := (select id from public.businesses where code = 'cosmetics');
  restaurant_category uuid;
  drinks_category uuid;
  skincare_category uuid;
  beauty_category uuid;
  room_id uuid;
begin
  insert into public.catalog_categories (business_id, slug, name, description, display_order, publication_status)
  values
    (restaurant_id, 'rice-and-curries', 'Rice & Curries', 'Sample Sri Lankan comfort food fixtures.', 1, 'published'),
    (restaurant_id, 'drinks', 'Drinks', 'Sample refreshing drinks.', 2, 'published'),
    (cosmetics_id, 'skin-care', 'Skin Care', 'Sample everyday skin care fixtures.', 1, 'published'),
    (cosmetics_id, 'beauty-essentials', 'Beauty Essentials', 'Sample beauty essentials.', 2, 'published')
  on conflict (business_id, slug) do update set name = excluded.name, description = excluded.description, display_order = excluded.display_order, publication_status = excluded.publication_status;

  select id into restaurant_category from public.catalog_categories where business_id = restaurant_id and slug = 'rice-and-curries';
  select id into drinks_category from public.catalog_categories where business_id = restaurant_id and slug = 'drinks';
  select id into skincare_category from public.catalog_categories where business_id = cosmetics_id and slug = 'skin-care';
  select id into beauty_category from public.catalog_categories where business_id = cosmetics_id and slug = 'beauty-essentials';

  insert into public.catalog_items (business_id, category_id, item_type, slug, name, sku, short_description, description, regular_price, currency, details, is_featured, display_order, publication_status, published_at)
  values
    (restaurant_id, restaurant_category, 'restaurant_item', 'yellow-girl-rice-curry', 'Yellow Girl Rice & Curry', 'SAMPLE-RES-001', 'A generous plate of fragrant rice with daily vegetable curries.', 'A development fixture for the restaurant menu.', 1850, 'LKR', '{"ingredients":"Steamed rice, seasonal vegetables, dhal","dietary":"Vegetarian option available","allergens":"May contain coconut"}', true, 1, 'published', now()),
    (restaurant_id, restaurant_category, 'restaurant_item', 'crispy-chicken-kottu', 'Crispy Chicken Kottu', 'SAMPLE-RES-002', 'Chopped roti, vegetables and spiced chicken wok-tossed to order.', 'A development fixture for the restaurant menu.', 2450, 'LKR', '{"ingredients":"Godamba roti, chicken, leek, carrot, egg","dietary":"","allergens":"Egg, wheat"}', true, 2, 'published', now()),
    (restaurant_id, drinks_category, 'restaurant_item', 'passion-lime-cooler', 'Passion Lime Cooler', 'SAMPLE-RES-003', 'Bright passion fruit, lime and sparkling water over ice.', 'A development fixture for the restaurant menu.', 950, 'LKR', '{"ingredients":"Passion fruit, lime, sparkling water","dietary":"Vegan","allergens":""}', false, 3, 'published', now()),
    (restaurant_id, restaurant_category, 'restaurant_item', 'coconut-dhal-bowl', 'Coconut Dhal Bowl', 'SAMPLE-RES-004', 'Creamy dhal, coconut sambol and warm rice in a comforting bowl.', 'A development fixture for the restaurant menu.', 1650, 'LKR', '{"ingredients":"Red lentils, coconut milk, rice, sambol","dietary":"Vegetarian","allergens":"Coconut"}', false, 4, 'published', now()),
    (restaurant_id, drinks_category, 'restaurant_item', 'iced-cinnamon-coffee', 'Iced Cinnamon Coffee', 'SAMPLE-RES-005', 'Cold-brewed coffee with a gentle cinnamon finish.', 'A development fixture for the restaurant menu.', 1100, 'LKR', '{"ingredients":"Coffee, milk, cinnamon","dietary":"","allergens":"Milk"}', false, 5, 'published', now()),
    (cosmetics_id, skincare_category, 'cosmetics_product', 'daily-glow-cleanser', 'Daily Glow Cleanser', 'SAMPLE-COS-001', 'A gentle gel cleanser for a fresh-feeling morning routine.', 'A development fixture for the cosmetics catalogue.', 3200, 'LKR', '{"ingredients":"Sample formula: aloe, glycerin, green tea","usage":"Massage onto damp skin and rinse.","safety":"Patch test before use.","size":"100 ml"}', true, 1, 'published', now()),
    (cosmetics_id, skincare_category, 'cosmetics_product', 'sunlit-face-mist', 'Sunlit Face Mist', 'SAMPLE-COS-002', 'A lightweight hydrating mist for an easy midday refresh.', 'A development fixture for the cosmetics catalogue.', 2800, 'LKR', '{"ingredients":"Sample formula: rose water, panthenol","usage":"Mist over clean skin or makeup.","safety":"Avoid direct contact with eyes.","size":"80 ml"}', true, 2, 'published', now()),
    (cosmetics_id, beauty_category, 'cosmetics_product', 'soft-sheen-lip-colour', 'Soft Sheen Lip Colour', 'SAMPLE-COS-003', 'A comfortable sheer tint with a soft, buildable finish.', 'A development fixture for the cosmetics catalogue.', 2400, 'LKR', '{"ingredients":"Sample cosmetic formula","usage":"Apply directly from the tube.","safety":"Discontinue if irritation occurs.","size":"Rosewood sample shade"}', false, 3, 'published', now()),
    (cosmetics_id, skincare_category, 'cosmetics_product', 'cloud-cream-moisturiser', 'Cloud Cream Moisturiser', 'SAMPLE-COS-004', 'A soft daily moisturiser for a comfortable, dewy finish.', 'A development fixture for the cosmetics catalogue.', 3600, 'LKR', '{"ingredients":"Sample formula: squalane, shea butter, ceramides","usage":"Apply after cleansing.","safety":"Patch test before use.","size":"50 ml"}', false, 4, 'published', now()),
    (cosmetics_id, beauty_category, 'cosmetics_product', 'sunset-cheek-tint', 'Sunset Cheek Tint', 'SAMPLE-COS-005', 'A blendable cheek tint with a warm sunset flush.', 'A development fixture for the cosmetics catalogue.', 2600, 'LKR', '{"ingredients":"Sample cosmetic formula","usage":"Tap onto cheeks and blend with fingertips.","safety":"Discontinue if irritation occurs.","size":"Warm coral sample shade"}', false, 5, 'published', now())
  on conflict (business_id, slug) do update set category_id = excluded.category_id, name = excluded.name, sku = excluded.sku, short_description = excluded.short_description, description = excluded.description, regular_price = excluded.regular_price, details = excluded.details, is_featured = excluded.is_featured, display_order = excluded.display_order, publication_status = excluded.publication_status, published_at = excluded.published_at;

  insert into public.villa_room_types (business_id, slug, name, short_description, description, regular_nightly_rate, currency, max_guests, max_adults, max_children, bed_configuration, room_size_text, amenities, is_featured, display_order, publication_status, published_at)
  values
    (villa_id, 'garden-suite', 'Garden Suite', 'A calm sample suite opening toward a private garden.', 'A development fixture for the Villa room catalogue.', 28500, 'LKR', 2, 2, 0, 'King bed', '42 m²', 'Wi-Fi, breakfast, garden view', true, 1, 'published', now()),
    (villa_id, 'family-pavilion', 'Family Pavilion', 'A spacious sample pavilion for slow mornings together.', 'A development fixture for the Villa room catalogue.', 42000, 'LKR', 4, 3, 2, 'King bed and twin beds', '68 m²', 'Wi-Fi, breakfast, terrace, garden view', true, 2, 'published', now()),
    (villa_id, 'poolside-cabana', 'Poolside Cabana', 'A breezy sample cabana made for unhurried afternoons.', 'A development fixture for the Villa room catalogue.', 33500, 'LKR', 2, 2, 0, 'Queen bed', '36 m²', 'Wi-Fi, breakfast, pool access', false, 3, 'published', now()),
    (villa_id, 'sunset-loft', 'Sunset Loft', 'A bright sample loft with a private terrace.', 'A development fixture for the Villa room catalogue.', 39000, 'LKR', 3, 2, 1, 'King bed and day bed', '54 m²', 'Wi-Fi, breakfast, terrace, sunset view', false, 4, 'published', now()),
    (villa_id, 'garden-family-house', 'Garden Family House', 'A generous sample house for longer family stays.', 'A development fixture for the Villa room catalogue.', 52000, 'LKR', 5, 4, 2, 'King bed and three single beds', '82 m²', 'Wi-Fi, breakfast, garden, outdoor dining', false, 5, 'published', now())
  on conflict (business_id, slug) do update set name = excluded.name, short_description = excluded.short_description, description = excluded.description, regular_nightly_rate = excluded.regular_nightly_rate, max_guests = excluded.max_guests, max_adults = excluded.max_adults, max_children = excluded.max_children, bed_configuration = excluded.bed_configuration, room_size_text = excluded.room_size_text, amenities = excluded.amenities, is_featured = excluded.is_featured, display_order = excluded.display_order, publication_status = excluded.publication_status, published_at = excluded.published_at;

  select id into room_id from public.villa_room_types where business_id = villa_id and slug = 'garden-suite';
  insert into public.villa_amenities (business_id, name, icon_name, display_order)
  values (villa_id, 'Wi-Fi', 'wifi', 1), (villa_id, 'Breakfast', 'coffee', 2), (villa_id, 'Garden view', 'leaf', 3)
  on conflict (business_id, name) do nothing;
  insert into public.villa_room_amenities (room_type_id, amenity_id, business_id)
  select room_id, id, villa_id from public.villa_amenities where business_id = villa_id
  on conflict do nothing;

  insert into public.page_sections (business_id, page_key, section_key, section_type, draft_content, published_content, publication_status, published_revision, published_at)
  values
    (restaurant_id, 'home', 'sample-intro', 'rich_text', '{"title":"Good food, easy days","body":"Sample content for local development. Replace with the approved Food Hut story before launch."}', '{"title":"Good food, easy days","body":"Sample content for local development. Replace with the approved Food Hut story before launch."}', 'published', 1, now()),
    (villa_id, 'home', 'sample-intro', 'rich_text', '{"title":"A softer pace by the coast","body":"Sample content for local development. Replace with the approved Villa story before launch."}', '{"title":"A softer pace by the coast","body":"Sample content for local development. Replace with the approved Villa story before launch."}', 'published', 1, now()),
    (cosmetics_id, 'home', 'sample-intro', 'rich_text', '{"title":"Everyday rituals, made luminous","body":"Sample content for local development. Replace with the approved Cosmetics story before launch."}', '{"title":"Everyday rituals, made luminous","body":"Sample content for local development. Replace with the approved Cosmetics story before launch."}', 'published', 1, now())
  on conflict (business_id, page_key, section_key) do update set published_content = excluded.published_content, draft_content = excluded.draft_content, publication_status = excluded.publication_status, published_revision = excluded.published_revision, published_at = excluded.published_at;
end;
$$;
