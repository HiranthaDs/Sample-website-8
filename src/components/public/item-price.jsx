import { formatCurrency } from "@/lib/utils";
export function ItemPrice({ regular, promotional, currency, nightly = false }) {
  const price = promotional ?? regular;
  if (price == null) return null;
  const discounted =
    regular != null && promotional != null && Number(promotional) < Number(regular);
  return (
    <span className="item-price">
      <strong>
        {discounted && <span className="sr-only">Current price </span>}
        {formatCurrency(price, currency)}
      </strong>
      {discounted && (
        <del>
          <span className="sr-only">Regular price </span>
          {formatCurrency(regular, currency)}
        </del>
      )}
      {nightly && <small>per night</small>}
    </span>
  );
}
