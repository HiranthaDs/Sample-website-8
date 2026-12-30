import { ExpandCopy } from "./expand-copy";
import { RecentlyViewed } from "@/features/cosmetics/recently-viewed";
import { getPublishedCatalog } from "@/lib/data/public";
import { Recommendations } from "@/components/public/recommendations";
import Link from "next/link";
import { getPublishedLocation } from "@/lib/data/public";
import { DetailGallery } from "./detail-gallery";
import { isPublicImage } from "./editorial-image";
import { ItemOptions } from "./item-options";
import { catalogueUrl } from "./catalogue-navigation";

const fields = {
  ingredients: "Ingredients",
  dietary: "Dietary information",
  allergens: "Allergens",
  usage: "How to use",
  safety: "Safety information",
  size: "Size or shade",
};

export async function CatalogueDetail({ business, item, variants, query = {} }) {
  const food = business === "restaurant";
  const base = "/" + business;
  const businessName = food ? "Food Hut" : "Cosmetics";
  const catalogue = base + (food ? "/menu" : "/products");
  const back =
    catalogueUrl(catalogue, query.q, query.category, food ? undefined : query.sort) +
    "#item-" +
    item.slug;
  const location = await getPublishedLocation(business);
  const contact = location ? { phone: location.phone, email: location.email } : null;
  const details = (
    food ? ["allergens", "dietary", "ingredients"] : ["size", "usage", "ingredients", "safety"]
  ).filter((k) => typeof item.details?.[k] === "string" && item.details[k].trim());
  const photos = item.editorial_images?.filter(isPublicImage) ?? [];
  return (
    <article className="item-page business-frame">
      <nav aria-label="Breadcrumb" className="item-trail">
        <Link href={base}>{businessName}</Link>
        <span aria-hidden="true">/</span>
        <Link href={back}>{food ? "All menu items" : "All products"}</Link>
      </nav>
      <div className={"item-spread" + (photos.length ? "" : " text-only")}>
        <header className="item-name">
          {item.brand && <p className="entry-label">{item.brand}</p>}
          <h1>{item.name}</h1>
          {item.short_description && <ExpandCopy text={item.short_description} limit={20} />}
        </header>
        <DetailGallery images={photos} name={item.name} />
        <div className="item-buy">
          <ItemOptions
            item={{
              id: item.id,
              name: item.name,
              regular_price: item.regular_price,
              promotional_price: item.promotional_price,
              currency: item.currency,
              availability_status: item.availability_status,
              availability_note: item.availability_note,
              sku: item.sku,
            }}
            variants={variants}
            contact={contact}
            businessName={businessName}
            food={food}
          />
          {!contact?.phone && !contact?.email && location && (
            <Link className="business-action" href={base + "/contact"}>
              Contact {businessName}
            </Link>
          )}
        </div>
        <div className="item-information">
          {item.description && item.description !== item.short_description && (
            <section>
              <h2>{food ? "About this dish" : "About this product"}</h2>
              <ExpandCopy text={item.description} limit={60} />
            </section>
          )}
          {details.map((k) => (
            <details key={k} open={(food && k === "allergens") || (!food && k === "size")}>
              <summary>{fields[k]}</summary>
              <p>{item.details[k]}</p>
            </details>
          ))}
          <Link className="item-return" href={back}>
            {food ? "Back to the menu" : "Back to the collection"}
          </Link>
        </div>
      </div>
      <Recommendations business={business} item={item} />
      {business === "cosmetics" && (
        <RecentlyViewed
          item={{ id: item.id }}
          products={(await getPublishedCatalog("cosmetics", "cosmetics_product")).items}
        />
      )}
    </article>
  );
}
