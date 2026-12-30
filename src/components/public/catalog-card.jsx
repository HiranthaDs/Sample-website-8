import Link from "next/link";
import { ArrowUpRight, Flower2 } from "lucide-react";
import { AddToCart } from "@/features/restaurant/add-to-cart";
import { EditorialImage, isPublicImage } from "./editorial-image";
import { ItemPrice } from "./item-price";

function FoodDishCard({ item, href, image }) {
  const available = item.availability_status === "available";
  return (
    <article id={"item-" + item.slug} className="menu-item-card">
      {image && (
        <Link href={href} className="dish-thumbnail" tabIndex={-1} aria-hidden="true">
          <EditorialImage image={image} />
        </Link>
      )}
      <div className="dish-details">
        <h3>
          <Link href={href} aria-label={`View ${item.name}`}>
            {item.name}
          </Link>
        </h3>
        {item.short_description && <p>{item.short_description}</p>}
        {!available && item.availability_status && <span>{item.availability_status}</span>}
        <ItemPrice
          regular={item.regular_price}
          promotional={item.promotional_price}
          currency={item.currency}
        />
        <div className="dish-actions">
          {available && !item.variants?.length ? (
            <AddToCart itemId={item.id} label="Add to basket" />
          ) : (
            <Link href={href}>{available ? "Choose options" : "View details"}</Link>
          )}
        </div>
      </div>
    </article>
  );
}

export function CatalogCard({ item, href, tone, category }) {
  const image = item.editorial_images?.find(isPublicImage);
  const villa = tone === "villa";
  if (tone === "restaurant") return <FoodDishCard item={item} href={href} image={image} />;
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
            {villa ? "Explore room" : "View product"}
            <ArrowUpRight size={16} aria-hidden="true" />
          </span>
        </div>
      </div>
    </>
  );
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
