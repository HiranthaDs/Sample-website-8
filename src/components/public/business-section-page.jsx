import Link from "next/link";

import { getPublishedEditorial } from "@/features/editorial/public-data";
import { getActiveOffers, getPublishedLocation } from "@/lib/data/public";
import { businessThemes } from "./business-config";
import { BusinessPageHeading } from "./business-page-heading";
import { EmptyCatalog } from "./empty-catalog";
import { ImageGallery } from "./editorial-image";
import { DetailGallery } from "./detail-gallery";
import { PromotionCard } from "./promotion-card";

const titles = {
  offers: "Offers",
  packages: "Packages",
  events: "Events",
  bundles: "Bundles",
  facilities: "Facilities",
  gallery: "Gallery",
  about: "About",
  contact: "Contact",
};
const listings = new Set(["offers", "packages", "events", "bundles"]);

export function businessSectionMetadata(business, section) {
  if (!Object.hasOwn(titles, section)) return {};
  return {
    title: businessThemes[business].name + " " + titles[section],
    alternates: { canonical: "/" + business + "/" + section },
  };
}

function safeDirections(value) {
  try {
    return new URL(value).protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}

function ContactDetails({ location }) {
  const address = [
    location.address_line_1,
    location.address_line_2,
    location.city,
    location.district,
    location.postal_code,
    location.country,
  ].filter(Boolean);
  const directions = safeDirections(location.directions_url ?? location.maps_url);
  return (
    <article className="business-contact">
      <div>
        <h2>{location.name}</h2>
        {address.length > 0 && <address className="mt-4 not-italic">{address.join(", ")}</address>}
        {location.contact_instructions && (
          <p className="mt-4 whitespace-pre-line">{location.contact_instructions}</p>
        )}
      </div>
      <div className="business-actions">
        {location.phone && (
          <a className="business-action" href={"tel:" + location.phone}>
            Call {location.phone}
          </a>
        )}
        {location.email && (
          <a className="business-action" href={"mailto:" + location.email}>
            Email us
          </a>
        )}
        {directions && (
          <a
            className="business-action business-action-secondary"
            href={directions}
            target="_blank"
            rel="noreferrer"
          >
            Get directions
          </a>
        )}
      </div>
    </article>
  );
}

export async function BusinessSectionPage({ business, section }) {
  const listing = listings.has(section);
  const title = titles[section];
  const records =
    section === "offers"
      ? await getActiveOffers(business)
      : section === "contact"
        ? []
        : await getPublishedEditorial(business, section, listing ? 30 : 1);
  const content = !listing && records[0];
  const location = section === "contact" ? await getPublishedLocation(business) : null;
  const theme = businessThemes[business];

  return (
    <>
      <BusinessPageHeading
        business={business}
        title={content?.title ?? title}
        image={content?.images?.[0]}
      />
      <section className="business-frame business-page-body">
        {content?.description && <p className="section-prose">{content.description}</p>}
        {listing &&
          (records.length ? (
            <div className={business === "restaurant" ? "food-specials" : "business-card-grid"}>
              {records.map((record) => (
                <PromotionCard
                  key={record.id}
                  record={record}
                  section={section}
                  business={business}
                />
              ))}
            </div>
          ) : (
            <EmptyCatalog
              title={
                "No " +
                (section === "offers" ? "active " : "") +
                title.toLowerCase() +
                " at the moment"
              }
              description="Check back for updates."
            />
          ))}
        {section === "contact" &&
          (location ? (
            <ContactDetails location={location} />
          ) : (
            <EmptyCatalog
              title="Contact details are coming soon"
              description="Check back for the latest contact information."
            />
          ))}
        {content &&
          (section === "gallery" ? (
            <DetailGallery images={content.images} name={theme.name + " gallery"} />
          ) : (
            <ImageGallery images={content.images?.slice(1)} />
          ))}
        {!listing && section !== "contact" && !content && (
          <EmptyCatalog
            title={title + " information is coming soon"}
            description="Check back for updates."
          />
        )}
        {!listing && section !== "contact" && (
          <Link href={theme.primary[1]} className="business-action mt-8">
            {theme.primary[0]}
          </Link>
        )}
      </section>
    </>
  );
}
