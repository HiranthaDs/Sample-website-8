import { Search } from "lucide-react";
import Form from "next/form";
import Link from "next/link";

import { getPublishedCatalog, getPublishedRooms } from "@/lib/data/public";
import { catalogueUrl } from "./catalogue-navigation";
import { BusinessPageHeading } from "./business-page-heading";
import { CatalogCard } from "./catalog-card";

import { EmptyCatalog } from "./empty-catalog";

const labels = {
  restaurant: ["The menu", "menu", "restaurant_item"],
  cosmetics: ["The collection", "products", "cosmetics_product"],
  villa: ["Rooms", "rooms"],
};

function FoodMenuItems({ items, categories, href, query, category }) {
  const categoryNames = new Map(categories.map(({ id, name }) => [id, name]));
  const groups = Map.groupBy(items, (item) =>
    categoryNames.has(item.category_id) ? item.category_id : null,
  );

  return (
    <div className="food-menu">
      {Array.from(groups, ([categoryId, entries]) => (
        <section key={categoryId ?? "other"}>
          <h2>
            {categoryId
              ? categoryNames.get(categoryId)
              : groups.size > 1
                ? "Other dishes"
                : "Dishes"}
          </h2>
          <ul>
            {entries.map((item) => (
              <li key={item.id}>
                <CatalogCard
                  tone="restaurant"
                  item={item}
                  href={catalogueUrl(href + "/" + item.slug, query, category?.slug)}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function CatalogueControls({ business, href, query, categories, category, sort, count }) {
  const label = business === "cosmetics" ? "Search products" : "Search the menu";
  const SearchForm = business === "cosmetics" ? Form : "form";

  return (
    <div className="catalogue-controls">
      <SearchForm
        action={href}
        role="search"
        id="catalog-search"
        className="catalogue-search"
        aria-label={label}
      >
        <label htmlFor="catalog-query">{label}</label>
        {category && <input type="hidden" name="category" value={category.slug} />}
        {sort && <input type="hidden" name="sort" value={sort} />}
        <div>
          <input
            key={query}
            type="search"
            name="q"
            id="catalog-query"
            placeholder={business === "cosmetics" ? "Search products or brands" : undefined}
            defaultValue={query}
            maxLength={80}
          />
          <button type="submit" aria-label={label}>
            <Search size={18} aria-hidden="true" />
          </button>
        </div>
        {query && <Link href={catalogueUrl(href, "", category?.slug, sort)}>Clear search</Link>}
      </SearchForm>
      {categories.length > 0 && (
        <nav aria-label="Categories">
          <Link
            href={catalogueUrl(href, query, undefined, sort)}
            className="business-filter"
            aria-current={!category ? "page" : undefined}
          >
            All
          </Link>
          {categories.map((item) => (
            <Link
              key={item.id}
              href={catalogueUrl(href, query, item.slug, sort)}
              className="business-filter"
              aria-current={category?.id === item.id ? "page" : undefined}
            >
              {item.name}
            </Link>
          ))}
        </nav>
      )}
      {business === "cosmetics" && (
        <Form action={href} className="catalogue-sort">
          {query && <input type="hidden" name="q" value={query} />}
          {category && <input type="hidden" name="category" value={category.slug} />}
          <label htmlFor="catalog-sort">Sort by</label>
          <div>
            <select name="sort" id="catalog-sort" defaultValue={sort} key={sort}>
              <option value="">Featured</option>
              <option value="price-low">Price, low to high</option>
              <option value="price-high">Price, high to low</option>
              <option value="name">Name, A to Z</option>
            </select>
            <button type="submit">Apply</button>
          </div>
          <span>
            {count} {count === 1 ? "product" : "products"}
          </span>
        </Form>
      )}
    </div>
  );
}

export async function CatalogueList({ business, categorySlug, searchQuery, sortBy }) {
  const [title, section, type] = labels[business];
  const href = "/" + business + "/" + section;
  const data = type ? await getPublishedCatalog(business, type) : await getPublishedRooms();
  const categories = data.categories ?? [];
  const category = categories.find((item) => item.slug === categorySlug);
  const query = typeof searchQuery === "string" ? searchQuery.trim().slice(0, 80) : "";
  const normalized = query.toLocaleLowerCase("en-LK");
  const sort =
    business === "cosmetics" && ["price-low", "price-high", "name"].includes(sortBy) ? sortBy : "";
  const items = (data.items ?? data.rooms).filter((item) => {
    if (categorySlug && (!category || item.category_id !== category.id)) return false;
    return (
      !normalized ||
      [item.name, item.brand, item.short_description].some((value) =>
        value?.toLocaleLowerCase("en-LK").includes(normalized),
      )
    );
  });
  if (sort === "name") items.sort((a, b) => a.name.localeCompare(b.name, "en-LK"));
  if (sort === "price-high" || sort === "price-low") {
    const direction = sort === "price-low" ? 1 : -1;
    items.sort(
      (a, b) =>
        direction *
        ((a.promotional_price ?? a.regular_price) - (b.promotional_price ?? b.regular_price)),
    );
  } else if (!sort && business === "cosmetics") {
    items.sort((a, b) => Number(b.is_featured) - Number(a.is_featured));
  }

  return (
    <>
      <BusinessPageHeading
        business={business}
        immersive={business === "villa"}
        image={
          business === "villa"
            ? items.find((room) => room.editorial_images?.length)?.editorial_images[0]
            : undefined
        }
        title={category?.name ?? title}
        description={category?.description}
        variant={business === "cosmetics" ? "hero" : "feature"}
      />
      <section
        id="catalog-results"
        className="business-frame business-page-body catalogue-results"
        aria-label={title}
      >
        {type && (
          <CatalogueControls
            business={business}
            href={href}
            query={query}
            categories={categories}
            category={category}
            sort={sort}
            count={items.length}
          />
        )}
        {items.length === 0 ? (
          <EmptyCatalog
            title={
              query || categorySlug
                ? "No matches found"
                : business === "villa"
                  ? "Room listings are coming soon"
                  : business === "cosmetics"
                    ? "The collection is being prepared"
                    : "The menu is being updated"
            }
            description={
              query || categorySlug
                ? "Try a different search or clear the current filter."
                : "You can explore the rest of " +
                  (business === "restaurant"
                    ? "Food Hut"
                    : "the " + (business === "villa" ? "Villa" : "Cosmetics site")) +
                  "."
            }
            href={query || categorySlug ? href : "/" + business}
            action={
              query || categorySlug
                ? "Clear filters"
                : "Explore " +
                  (business === "restaurant"
                    ? "Food Hut"
                    : business === "villa"
                      ? "the Villa"
                      : "Cosmetics")
            }
          />
        ) : business === "restaurant" ? (
          <FoodMenuItems
            items={items}
            categories={categories}
            href={href}
            query={query}
            category={category}
          />
        ) : (
          <div className="business-card-grid">
            {items.map((item) => (
              <CatalogCard
                key={item.id}
                item={item}
                tone={business}
                category={categories.find((c) => c.id === item.category_id)?.name}
                href={catalogueUrl(href + "/" + item.slug, query, category?.slug, sort)}
              />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
