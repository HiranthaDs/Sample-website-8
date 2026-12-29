import Link from "next/link";
import { ArrowUpRight, Flower2 } from "lucide-react";
import { AddToCart } from "@/features/restaurant/add-to-cart";
import { EditorialImage, isPublicImage } from "./editorial-image";
import { ItemPrice } from "./item-price";

export function CatalogCard({ item, href, tone, category }) {
  const image = item.editorial_images?.find(isPublicImage);
  const villa = tone === "villa";
  const food = tone === "restaurant";
  const facts = villa
    ? [
        item.max_guests && `Up to ${item.max_guests} ${item.max_guests === 1 ? "guest" : "guests"}`,
        item.bed_configuration,
        item.room_size_text,
      ].filter(Boolean)
    : [];
  const content = (
    <>
      {image ? (
        <div className="entry-image">
          <EditorialImage image={image} />
        </div>
      ) : food ? (
        <div className="entry-image">
          <span className="entry-image-fallback">Yellow Girl Food Hut</span>
        </div>
      ) : tone === "cosmetics" ? (
        <div className="cosmetics-photo-placeholder" aria-hidden="true">
          <Flower2 strokeWidth={1} size={42} />
        </div>
      ) : null}
      {tone === "cosmetics" &&
        item.promotional_price != null &&
        Number(item.promotional_price) < Number(item.regular_price) && (
          <span className="cosmetics-deal">DEAL</span>
        )}
      <div className="entry-copy">
        {(item.brand || category) && <p className="entry-label">{item.brand || category}</p>}
        <h3>{item.name}</h3>
        {facts.length > 0 && <p className="entry-facts">{facts.join(" · ")}</p>}
        {item.short_description && <p className="entry-summary">{item.short_description}</p>}
        {item.availability_status && item.availability_status !== "available" && (
          <span className="entry-status">{item.availability_status}</span>
        )}
        <div className="entry-bottom">
          <ItemPrice
            regular={villa ? item.regular_nightly_rate : item.regular_price}
            promotional={villa ? item.promotional_nightly_rate : item.promotional_price}
            currency={item.currency}
            nightly={villa}
          />
          <span className="entry-open">
            {villa ? "Explore room" : food ? "View dish" : "View product"}
            <ArrowUpRight size={16} aria-hidden="true" />
          </span>
        </div>
      </div>
    </>
  );
  if (food) {
    const available = item.availability_status === "available";
    return (
      <article id={"item-" + item.slug} className="menu-item-card">
        <Link href={href} className="entry-card entry-restaurant" aria-label={`View ${item.name}`}>
          {content}
        </Link>
        <div className="menu-item-actions">
          {available && !item.variants?.length ? (
            <AddToCart itemId={item.id} label="Add to basket" />
          ) : (
            <Link href={href}>{available ? "Choose options" : "View details"}</Link>
          )}
        </div>
      </article>
    );
  }
  return (
    <Link
      href={href}
      id={"item-" + item.slug}
      className={"entry-card entry-" + tone}
      aria-label={`View ${item.name}`}
    >
      {content}
    </Link>
  );
}
