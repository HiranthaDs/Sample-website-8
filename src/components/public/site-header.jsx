import Link from "next/link";

const links = [
  ["Villa", "/villa"],
  ["Food Hut", "/restaurant"],
  ["Cosmetics", "/cosmetics"],
  ["About us", "/about"],
];

function Navigation({ className = "" }) {
  return (
    <nav className={className} aria-label="Primary navigation">
      {links.map(([label, href]) => (
        <Link key={href} href={href}>
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function SiteHeader() {
  return (
    <header className="brand-header">
      <div className="brand-frame">
        <Link href="/" className="brand-signature" aria-label="Yellow Girl home">
          Yellow Girl<span>.</span>
        </Link>
        <Navigation className="brand-desktop-nav" />
        <details className="brand-menu">
          <summary aria-label="Open primary navigation">
            <span>Menu</span>
            <i aria-hidden="true" />
          </summary>
          <Navigation className="brand-mobile-nav" />
        </details>
      </div>
    </header>
  );
}
