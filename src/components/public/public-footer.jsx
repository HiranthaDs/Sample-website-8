import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getPublishedLocation } from "@/lib/data/public";

const businesses = [
  {
    code: "villa",
    name: "Villa",
    links: [
      ["Rooms", "rooms"],
      ["Plan a stay", "booking"],
      ["Facilities", "facilities"],
      ["Contact", "contact"],
    ],
  },
  {
    code: "restaurant",
    name: "Food Hut",
    links: [
      ["The menu", "menu"],
      ["Your basket", "cart"],
      ["Dining packages", "packages"],
      ["Contact", "contact"],
    ],
  },
  {
    code: "cosmetics",
    name: "Cosmetics",
    links: [
      ["Products", "products"],
      ["Bundles", "bundles"],
      ["Offers", "offers"],
      ["Contact", "contact"],
    ],
  },
];

export async function PublicFooter({ business }) {
  const location = business ? await getPublishedLocation(business) : null;
  const selected = businesses.find((entry) => entry.code === business);
  return (
    <footer className="yg-footer">
      <div className="yg-footer-inner">
        <div className="yg-footer-intro">
          <Link className="yg-footer-wordmark" href="/">
            Yellow Girl<span>.</span>
          </Link>
          <p>
            One name, three experiences. Find the right place for a stay, a meal, or your next
            beauty pick.
          </p>
          <Link className="yg-footer-explore" href={business ? "/" : "/#businesses"}>
            {business ? "Explore Yellow Girl" : "Explore our experiences"}{" "}
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <nav className="yg-footer-columns" aria-label="Explore Yellow Girl">
          {businesses.map((entry) => (
            <div key={entry.code}>
              <h2>
                <Link href={`/${entry.code}`}>{entry.name}</Link>
              </h2>
              {entry.links.map(([label, path]) => (
                <Link key={path} href={`/${entry.code}/${path}`}>
                  {label}
                </Link>
              ))}
            </div>
          ))}
          <div>
            <h2>Information</h2>
            <Link href="/about">Our story</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/admin/login">Staff portal</Link>
          </div>
        </nav>
        {location && (
          <div className="yg-footer-contact">
            <h2>Connect with {selected?.name}</h2>
            <div>
              {location.phone && <a href={`tel:${location.phone}`}>{location.phone}</a>}
              {location.email && <a href={`mailto:${location.email}`}>{location.email}</a>}
              {location.maps_url && (
                <a href={location.maps_url} target="_blank" rel="noopener noreferrer">
                  View published location <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        )}
        <div className="yg-footer-bottom">
          <small>© {new Date().getFullYear()} Yellow Girl. All rights reserved.</small>
          <a href="/images/CREDITS.md">Photography credits</a>
        </div>
      </div>
      <div className="yg-footer-maker">
        <span>
          Website development by{" "}
          <a href="https://www.hichweb.com" target="_blank" rel="noopener noreferrer">
            Hichweb Development
          </a>
        </span>
        <a href="tel:+94714112113">071 411 2113</a>
        <a href="https://www.hichweb.com" target="_blank" rel="noopener noreferrer">
          www.hichweb.com
        </a>
      </div>
    </footer>
  );
}
