import { formatCurrency } from "@/lib/utils";
import { ImageIcon } from "lucide-react";

export function ItemCardContent({ item }) {
  return (
    <>
      <span className="studio-item-photo">
        {item.image ? (
          // Optimized storage derivative, including signed draft previews.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.image} alt="" loading="lazy" />
        ) : (
          <ImageIcon aria-hidden="true" size={24} />
        )}
      </span>
      <span className="studio-item-copy">
        <strong>{item.name}</strong>
        {item.price != null && <span>{formatCurrency(item.price)}</span>}
        <small>
          {item.publication_status}
          {item.display_order != null && " · Display order " + item.display_order}
        </small>
      </span>
    </>
  );
}
