const field = (name, label, type = "text", options = {}) => ({ name, label, type, ...options });
const status = field("availability_status", "Availability", "select", {
  options: {
    available: "Available",
    unavailable: "Unavailable",
    seasonal: "Seasonal",
    discontinued: "Discontinued",
  },
});
const note = field("availability_note", "Availability note", "text", { max: 400 });
const featured = field("is_featured", "Show in featured listings", "checkbox");
const order = field("display_order", "Display order", "integer", {
  min: 0,
  max: 9999,
  defaultValue: 0,
});
const price = (name, label, required = false) => field(name, label, "money", { required });
const title = (name, label) => field(name, label, "text", { required: true, min: 2, max: 160 });
const summary = field("short_description", "Short description", "text", { max: 400 });
const description = field("description", "Description", "textarea", { max: 6000 });
const common = [summary, description];
const catalogue = [
  title("name", "Name"),
  ...common,
  price("regular_price", "Price (LKR)", true),
  price("promotional_price", "Promotional price (LKR)"),
  field("category_id", "Category", "category"),
  field("sku", "SKU", "text", { max: 80 }),
  status,
  note,
  featured,
  order,
];
const publishable = (table, permission, label, fields, maxImages = 0, imageWidth = 960) => ({
  table,
  permission,
  label,
  fields,
  maxImages,
  imageWidth,
});

const siteTypes = {
  restaurant: {
    packages: "Packages",
    events: "Events",
    hero: "Homepage",
    gallery: "Gallery",
    about: "About",
  },
  villa: {
    packages: "Packages",
    events: "Events",
    hero: "Homepage",
    gallery: "Gallery",
    about: "About",
    facilities: "Facilities",
  },
  cosmetics: {
    packages: "Packages",
    bundles: "Bundles",
    hero: "Homepage",
    gallery: "Gallery",
    about: "About",
  },
};
const editorialPageKeys = new Set(["hero", "gallery", "about", "facilities"]);

export function getEditorConfig(business, section) {
  if (!Object.hasOwn(siteTypes, business)) return null;
  if (business === "cosmetics" && section === "agents") {
    return publishable("cosmetics_agents", "content", "Agent", [
      title("name", "Agent name"),
      field("country", "Country", "country", { required: true }),
      field("whatsapp", "WhatsApp with country code", "tel", { required: true }),
      field("phone", "Call number with country code", "tel", { required: true }),
      field("description", "Short description", "textarea", { max: 600 }),
      order,
    ]);
  }
  if (business === "restaurant" && section === "menu") {
    return publishable(
      "catalog_items",
      "catalog",
      "Menu item",
      [
        ...catalogue,
        field("ingredients", "Ingredients", "textarea", { max: 2000, detail: true }),
        field("dietary", "Dietary information", "text", { max: 600, detail: true }),
        field("allergens", "Allergens", "text", { max: 600, detail: true }),
      ],
      3,
      800,
    );
  }
  if (business === "cosmetics" && section === "products") {
    return publishable(
      "catalog_items",
      "catalog",
      "Product",
      [
        ...catalogue,
        field("brand", "Brand"),
        ...["Ingredients", "How to use", "Safety information", "Size or shade"].map(
          (label, index) =>
            field(["ingredients", "usage", "safety", "size"][index], label, "textarea", {
              max: 2000,
              detail: true,
            }),
        ),
      ],
      3,
    );
  }
  if (business === "villa" && section === "rooms") {
    return publishable(
      "villa_room_types",
      "catalog",
      "Room",
      [
        title("name", "Room name"),
        ...common,
        price("regular_nightly_rate", "Nightly rate (LKR)", true),
        price("promotional_nightly_rate", "Promotional nightly rate (LKR)"),
        field("max_guests", "Total guest capacity", "integer", { required: true, min: 1, max: 50 }),
        field("max_adults", "Maximum adults", "integer", { required: true, min: 1, max: 50 }),
        field("max_children", "Maximum children", "integer", {
          required: true,
          min: 0,
          max: 50,
          defaultValue: 0,
        }),
        field("bed_configuration", "Bed configuration"),
        field("room_size_text", "Room size"),
        field("amenities", "Amenities", "textarea", { max: 1600 }),
        note,
        featured,
        order,
      ],
      6,
      1280,
    );
  }
  if (section === "offers") {
    return publishable(
      "offers",
      "offers",
      "Offer",
      [
        title("title", "Offer title"),
        ...common,
        field("offer_type", "Offer type", "select", {
          options: {
            percentage: "Percentage off",
            fixed_discount: "Fixed discount (LKR)",
            fixed_price: "Set price (LKR)",
            quantity: "Quantity offer",
            long_stay: "Long-stay offer",
          },
        }),
        field("target_type", "Applies to", "select", {
          options:
            business === "villa"
              ? { all: "All rooms", room_type: "An existing room type" }
              : {
                  all: "All items",
                  category: "An existing category",
                  catalog_item: "An existing item",
                },
          defaultValue: "all",
        }),
        field("target_id", "Offer target", "target"),
        field("offer_value", "Discount or set price", "money", { required: true }),
        field("minimum_value", "Minimum spend (LKR)", "money"),
        field("minimum_quantity", "Minimum quantity", "integer", { min: 1, max: 9999 }),
        field("minimum_nights", "Minimum nights", "integer", { min: 1, max: 9999 }),
        field("starts_at", "Starts (Sri Lanka time)", "datetime-local", { required: true }),
        field("ends_at", "Ends (Sri Lanka time)", "datetime-local", { required: true }),
        field("terms", "Terms", "textarea", { max: 3000 }),
        field("priority", "Priority", "integer", { min: 0, max: 9999, defaultValue: 0 }),
        field("homepage_visible", "Show on the homepage", "checkbox", { defaultValue: true }),
      ],
      { restaurant: 1, villa: 6, cosmetics: 3 }[business],
      business === "villa" ? 1280 : 960,
    );
  }
  if (section === "location") {
    return publishable("business_locations", "content", "Contact location", [
      { ...title("name", "Location name"), max: 120 },
      field("address_line_1", "Address line 1"),
      field("address_line_2", "Address line 2"),
      field("city", "City"),
      field("district", "District"),
      field("postal_code", "Postal code"),
      field("country", "Country", "text", { required: true, defaultValue: "Sri Lanka" }),
      field("phone", "Phone with country code", "tel"),
      field("email", "Contact email", "email"),
      field("directions_url", "Directions URL", "url"),
      field("contact_instructions", "Contact instructions", "textarea", { max: 1800 }),
    ]);
  }
  if (section === "categories" && business !== "villa") {
    return publishable(
      "catalog_categories",
      "catalog",
      "Category",
      [{ ...title("name", "Category name"), max: 100 }, description, order],
      business === "cosmetics" ? 1 : 0,
    );
  }

  const siteKind = Object.hasOwn(siteTypes[business], section) ? section : null;
  if (!siteKind) return null;
  const single = editorialPageKeys.has(siteKind);
  const labels = {
    packages: "Package",
    events: "Event",
    bundles: "Bundle",
    hero: "Homepage",
    gallery: "Gallery",
    about: "About page",
    facilities: "Facilities",
  };
  const fields = [title("title", "Title"), description];
  if (!single)
    fields.push(
      price("price", "Price (LKR)", ["bundles", "packages"].includes(siteKind)),
      field("terms", "What's included or terms", "textarea", { max: 3000 }),
      order,
    );
  if (["bundles", "packages"].includes(siteKind))
    fields.push(field("contents", "Included items", "contents"));
  if (siteKind === "events")
    fields.push(field("event_at", "Event date and time (Sri Lanka time)", "datetime-local"));
  return {
    ...publishable(
      "page_sections",
      "content",
      labels[siteKind],
      fields,
      siteKind === "gallery"
        ? 20
        : siteKind === "hero"
          ? 3
          : single
            ? 1
            : { restaurant: 1, villa: 6, cosmetics: 3 }[business],
      ["hero", "gallery"].includes(siteKind) ? 1600 : business === "villa" ? 1280 : 960,
    ),
    siteKind,
    single,
  };
}

export function websiteSections(business) {
  return Object.entries(siteTypes[business] ?? {}).filter(([kind]) => editorialPageKeys.has(kind));
}

export function isPromotionSection(section) {
  return ["packages", "bundles", "events"].includes(section);
}

export const draftBucket = "yellow-girl-drafts";
export const publicBucket = "yellow-girl-public";
export const editorialPageKey = "business-editorial";
export const maxImageBytes = 220 * 1024;
