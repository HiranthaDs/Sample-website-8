import Link from "next/link";
import { SitePhotograph } from "./site-photograph";
import { businessThemes } from "./business-config";

export function BusinessPageHeading({
  business,
  title,
  description,
  image,
  variant = "feature",
  immersive = false,
}) {
  if (business === "cosmetics") {
    return (
      <header className="cosmetics-section business-frame">
        <nav className="item-trail" aria-label="Breadcrumb">
          <Link href="/cosmetics">Cosmetics</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{title}</span>
        </nav>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
        {image && <SitePhotograph business={business} image={image} eager />}
      </header>
    );
  }
  return (
    <header
      className={
        "business-page-heading section-cover photo-cover " + (immersive ? "immersive-cover" : "")
      }
    >
      <SitePhotograph business={business} image={image} variant={variant} eager />
      {business === "villa" && !image && (
        <span className="villa-photo-note">Illustrative photograph</span>
      )}
      <div className="section-cover-copy business-frame">
        <p className="business-kicker">Yellow Girl {businessThemes[business].name}</p>
        <h1>{title}</h1>
        {description && <p className="section-description">{description}</p>}
      </div>
    </header>
  );
}
