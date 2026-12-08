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
