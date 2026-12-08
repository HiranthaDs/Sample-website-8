import Link from "next/link";
import { SitePhotograph } from "@/components/public/site-photograph";

export const directory = [
  {
    code: "villa",
    name: "Villa",
    label: "Stays",
    primary: "Explore the Villa",
    description:
      "Compare room photographs, sleeping arrangements and nightly rates. Look through the facilities and stay packages before you choose your dates.",
    links: [
      ["Rooms", "rooms"],
      ["Stay packages", "packages"],
      ["Plan a stay", "booking"],
    ],
  },
  {
    code: "restaurant",
    name: "Food Hut",
    label: "Dining",
    primary: "Visit Food Hut",
    description:
      "Browse the menu by dish or category. Open a dish for its price, available options and any ingredient or allergen notes shared by the kitchen.",
    links: [
      ["The menu", "menu"],
      ["Dining packages", "packages"],
      ["Events", "events"],
    ],
  },
  {
    code: "cosmetics",
    name: "Cosmetics",
    label: "Beauty",
    primary: "Explore Cosmetics",
    description:
      "Browse the collection by category and price. Take a closer look at product sizes, shades and care instructions, or explore bundles and current offers.",
    links: [
      ["Products", "products"],
      ["Bundles", "bundles"],
      ["Offers", "offers"],
    ],
  },
];

export function BusinessDirectory() {
  return (
    <section
      className="brand-directory brand-frame"
      id="businesses"
      aria-labelledby="directory-heading"
    >
      <h2 id="directory-heading">Explore Yellow Girl</h2>
      <div className="directory-grid">
        {directory.map((b) => (
          <article key={b.code} className={"directory-entry directory-" + b.code}>
            <Link href={"/" + b.code} className="directory-photo" aria-label={b.primary}>
              <SitePhotograph business={b.code} variant="feature" />
              <span>{b.label}</span>
            </Link>
            <h3>
              <Link href={"/" + b.code}>{b.name}</Link>
            </h3>
            <p>{b.description}</p>
            <nav aria-label={b.name + " quick links"}>
              {b.links.map(([name, path]) => (
                <Link key={path} href={"/" + b.code + "/" + path}>
                  {name}
                </Link>
              ))}
            </nav>
          </article>
        ))}
      </div>
    </section>
  );
}
