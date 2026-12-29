export const workspaceConfig = {
  restaurant: {
    name: "Food Hut",
    eyebrow: "Food & hospitality operations",
    description:
      "Manage menu information, order requests, customers, offers, and published restaurant details.",
    color: "var(--restaurant)",
    softColor: "var(--restaurant-soft)",
    publicHref: "/restaurant",
    modules: [
      {
        slug: "kitchen",
        label: "Kitchen",
        description: "View order rounds and mark dishes cooked.",
        icon: "orders",
      },
      {
        slug: "dine-in",
        label: "Dine In",
        description: "Take table orders, move tables and issue receipts.",
        icon: "orders",
      },
      {
        slug: "activity",
        label: "Activity log",
        description: "Review saved activity and download a report.",
        icon: "orders",
      },
      {
        slug: "orders",
        label: "Orders",
        description: "Review and follow up saved order requests.",
        icon: "orders",
      },
      {
        slug: "menu",
        label: "Menu",
        description: "Manage dishes, prices, variants, and availability.",
        icon: "catalog",
      },
      {
        slug: "categories",
        label: "Menu categories",
        description: "Group and order dishes on the menu.",
        icon: "catalog",
      },
      {
        slug: "packages",
        label: "Packages",
        description: "Publish dining packages with a photo and contact button.",
        icon: "offers",
      },
      {
        slug: "events",
        label: "Events",
        description: "Publish event details, dates and a contact button.",
        icon: "website",
      },
      {
        slug: "customers",
        label: "Customers",
        description: "View restaurant customer history and notes.",
        icon: "customers",
      },
      {
        slug: "offers",
        label: "Offers",
        description: "Prepare and publish restaurant promotions.",
        icon: "offers",
      },
      {
        slug: "website",
        label: "Website",
        description: "Review the restaurant's structured page content.",
        icon: "website",
      },
      {
        slug: "location",
        label: "Location",
        description: "Manage verified contact and location information.",
        icon: "location",
      },
    ],
  },
  villa: {
    name: "Villa",
    eyebrow: "Stay & reservation operations",
    description:
      "Manage booking requests, room information, guests, offers, and verified Villa details.",
    color: "var(--villa)",
    softColor: "var(--villa-soft)",
    publicHref: "/villa",
    modules: [
      {
        slug: "activity",
        label: "Activity log",
        description: "Review saved activity and download a report.",
        icon: "orders",
      },
      {
        slug: "bookings",
        label: "Bookings",
        description: "Review pending and confirmed stay requests.",
        icon: "bookings",
      },
      {
        slug: "rooms",
        label: "Rooms",
        description: "Manage room types, capacity, rates, and availability.",
        icon: "catalog",
      },
      {
        slug: "packages",
        label: "Packages",
        description: "Publish stay packages and inclusions.",
        icon: "offers",
      },
      {
        slug: "events",
        label: "Events",
        description: "Publish event dates and details.",
        icon: "website",
      },
      {
        slug: "customers",
        label: "Guests",
        description: "View Villa customer and stay history.",
        icon: "customers",
      },
      {
        slug: "offers",
        label: "Offers",
        description: "Prepare seasonal and long-stay promotions.",
        icon: "offers",
      },
      {
        slug: "website",
        label: "Website",
        description: "Review the Villa's structured page content.",
        icon: "website",
      },
      {
        slug: "location",
        label: "Location",
        description: "Manage directions and verified contact details.",
        icon: "location",
      },
    ],
  },
  cosmetics: {
    name: "Cosmetics",
    eyebrow: "Beauty & product operations",
    description:
      "Manage products, order requests, customers, offers, and published Cosmetics details.",
    color: "var(--cosmetics)",
    softColor: "var(--cosmetics-soft)",
    publicHref: "/cosmetics",
    modules: [
      {
        slug: "activity",
        label: "Activity log",
        description: "Review saved activity and download a report.",
        icon: "orders",
      },
      {
        slug: "orders",
        label: "Orders",
        description: "Review and follow up product requests.",
        icon: "orders",
      },
      {
        slug: "products",
        label: "Products",
        description: "Manage products, variants, pricing, and stock status.",
        icon: "catalog",
      },
      {
        slug: "agents",
        label: "Country agents",
        description: "Publish country contacts and WhatsApp numbers.",
        icon: "customers",
      },
      {
        slug: "categories",
        label: "Product categories",
        description: "Group related products.",
        icon: "catalog",
      },
      {
        slug: "packages",
        label: "Packages",
        description: "Publish skincare and beauty packages.",
        icon: "offers",
      },
      {
        slug: "bundles",
        label: "Bundles",
        description: "Publish product sets and what is included.",
        icon: "offers",
      },
      {
        slug: "customers",
        label: "Customers",
        description: "View Cosmetics customer and request history.",
        icon: "customers",
      },
      {
        slug: "offers",
        label: "Offers",
        description: "Prepare and publish Cosmetics promotions.",
        icon: "offers",
      },
      {
        slug: "website",
        label: "Website",
        description: "Review the Cosmetics structured page content.",
        icon: "website",
      },
      {
        slug: "location",
        label: "Contact",
        description: "Manage verified contact and location information.",
        icon: "location",
      },
    ],
  },
};

export function getWorkspaceConfig(code) {
  return Object.hasOwn(workspaceConfig, code) ? workspaceConfig[code] : null;
}
