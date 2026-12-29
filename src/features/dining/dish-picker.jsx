import { formatCurrency } from "@/lib/utils";
import Image from "next/image";

export function DishPicker({
  dishes,
  category,
  setCategory,
  search,
  setSearch,
  basket,
  setBasket,
}) {
  const terms = search.trim().toLowerCase().split(/\s+/);
  const matches = dishes.filter((dish) => {
    const description = [
      dish.name,
      dish.category,
      dish.sku,
      dish.short_description,
      dish.regular_price,
      dish.promotional_price,
    ]
      .join(" ")
      .toLowerCase();
    return (
      (!category || dish.category === category) && terms.every((term) => description.includes(term))
    );
  });
  function change(id, step) {
    setBasket((previous) => ({
      ...previous,
      [id]: Math.max(0, Math.min(100, (previous[id] || 0) + step)),
    }));
  }
  return (
    <>
      <div className="dish-filters">
        <label>
          Search menu
          <input
            type="search"
            value={search}
            placeholder="Dish, price or SKU"
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label>
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {[...new Set(dishes.map((d) => d.category).filter(Boolean))].sort().map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      {!matches.length && (
        <p role="status">
          {dishes.length
            ? "No matching dishes. Try another search or category."
            : "No dishes available."}
        </p>
      )}
      <div className="dining-menu">
        {matches.map((d) => (
          <article key={d.id} className="dish-option">
            {d.image && (
              <Image unoptimized src={d.image} alt="" loading="lazy" width={160} height={90} />
            )}
            <strong>{d.name}</strong>
            <small>{formatCurrency(d.promotional_price ?? d.regular_price)}</small>
            {basket[d.id] ? (
              <div className="dish-quantity">
                <button aria-label={"Remove one " + d.name} onClick={() => change(d.id, -1)}>
                  −
                </button>
                <output aria-label={"Quantity of " + d.name}>{basket[d.id]}</output>
                <button
                  disabled={basket[d.id] >= 100}
                  aria-label={"Add one " + d.name}
                  onClick={() => change(d.id, 1)}
                >
                  +
                </button>
              </div>
            ) : (
              <button
                className="dish-add"
                aria-label={"Add one " + d.name}
                onClick={() => change(d.id, 1)}
              >
                + Add
              </button>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
