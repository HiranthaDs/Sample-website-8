import Link from "next/link";
import { formatCurrency, formatDate } from "@/lib/utils";
import { EditorialImage, isPublicImage } from "./editorial-image";
export const promotionNames = {
  offers: "Offer",
  packages: "Package",
  events: "Event",
  bundles: "Bundle",
};
export function promotionValue(record) {
  if (record.discount_percentage != null) return record.discount_percentage + "% off";
  if (record.discount_amount != null) return formatCurrency(record.discount_amount) + " off";
  const value = record.fixed_price ?? record.price;
  return value != null ? formatCurrency(value) : null;
}
export function PromotionCard({ business, section, record }) {
  const photo = (record.editorial_images ?? record.images)?.find(isPublicImage);
  const href =
    "/" + business + "/" + section + "/" + (section === "offers" ? record.slug : record.id);
  return (
    <Link
      id={"item-" + record.id}
      className="entry-card promotion-entry"
      href={href}
      aria-label={"View " + record.title}
    >
      {photo && (
        <div className="entry-image">
          <EditorialImage image={photo} />
        </div>
      )}
      <div className="entry-copy">
        <p className="entry-label">{promotionNames[section]}</p>
        <h3>{record.title}</h3>
        {record.event_at && (
          <time dateTime={record.event_at}>
            {formatDate(record.event_at, { timeStyle: "short" })}
          </time>
        )}
        {(record.short_description || record.description) && (
          <p className="entry-summary">{record.short_description || record.description}</p>
        )}
        <div className="entry-bottom">
          <strong>{promotionValue(record)}</strong>
          <span className="entry-open">View {promotionNames[section].toLowerCase()}</span>
        </div>
      </div>
    </Link>
  );
}
