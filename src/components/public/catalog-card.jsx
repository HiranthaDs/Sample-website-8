import Link from "next/link";
import { ArrowUpRight, Flower2, BedDouble, Users, Maximize } from "lucide-react";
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

function VillaRoomCard({ item, href, image }) {
  const facts = [
    item.max_guests && {
      icon: Users,
      label: `Up to ${item.max_guests} ${item.max_guests === 1 ? "guest" : "guests"}`,
    },
    item.bed_configuration && { icon: BedDouble, label: item.bed_configuration },
    item.room_size_text && { icon: Maximize, label: item.room_size_text },
  ].filter(Boolean);
  return (
    <Link
      href={href}
      id={"item-" + item.slug}
      className="villa-room-card"
      aria-label={`View ${item.name}`}
    >
      <div className="villa-room-photo">
        {image ? (
          <EditorialImage image={image} />
        ) : (
          <span className="villa-room-no-photo">
            <BedDouble size={32} strokeWidth={1} aria-hidden="true" />
            Room photographs coming soon
          </span>
        )}
        <span className="villa-room-arrow" aria-hidden="true">
          <ArrowUpRight size={22} strokeWidth={1.5} />
        </span>
      </div>
      <div className="villa-room-copy">
        <h3>{item.name}</h3>
        {facts.length > 0 && (
          <ul className="villa-room-facts">
            {facts.map(({ icon: Icon, label }) => (
              <li key={label}>
                <Icon size={15} strokeWidth={1.5} aria-hidden="true" />
                {label}
              </li>
            ))}
          </ul>
        )}
        {item.short_description && (
          <p className="villa-room-description">{item.short_description}</p>
        )}
        <div className="villa-room-bottom">
          <ItemPrice
            regular={item.regular_nightly_rate}
            promotional={item.promotional_nightly_rate}
            currency={item.currency}
            nightly
          />
          <span className="villa-room-open">
            Explore room <ArrowUpRight size={16} aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export function CatalogCard({ item, href, tone, category }) {
  const image = item.editorial_images?.find(isPublicImage);
  if (tone === "villa") return <VillaRoomCard item={item} href={href} image={image} />;
  if (tone === "restaurant") return <FoodDishCard item={item} href={href} image={image} />;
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
        {item.short_description && <p className="entry-summary">{item.short_description}</p>}
        {item.availability_status && item.availability_status !== "available" && (
          <span className="entry-status">{item.availability_status}</span>
        )}
        <div className="entry-bottom">
          <ItemPrice
            regular={item.regular_price}
            promotional={item.promotional_price}
            currency={item.currency}
          />
          <span className="entry-open">
            View product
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
