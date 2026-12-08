import Link from "next/link";
import { BusinessDirectory } from "@/components/brand/business-directory";
import { CoastPhoto } from "@/components/brand/coast-photo";
import { SitePhotograph } from "@/components/public/site-photograph";
import { EditorialImage, isPublicImage } from "@/components/public/editorial-image";
import { ItemPrice } from "@/components/public/item-price";
import { getPublishedCatalog, getPublishedRooms } from "@/lib/data/public";

export default async function HomePage() {
  const [villa, food, cosmetics] = await Promise.all([
    getPublishedRooms(true),
    getPublishedCatalog("restaurant", "restaurant_item", true),
    getPublishedCatalog("cosmetics", "cosmetics_product", true),
  ]);
  const picks = [
    {
      title: "Rooms",
      href: "/villa/rooms",
      items: villa.rooms,
      base: "/villa/rooms",
      nightly: true,
    },
    {
      title: "From the menu",
      href: "/restaurant/menu",
      items: food.items,
      base: "/restaurant/menu",
    },
    {
      title: "Beauty picks",
      href: "/cosmetics/products",
      items: cosmetics.items,
      base: "/cosmetics/products",
    },
  ].filter((group) => group.items?.length);
  return (
    <>
      <section className="brand-cover">
        <CoastPhoto eager />
        <div className="brand-frame cover-copy">
          <nav className="brand-cover-cards" aria-label="Featured experiences">
            <Link href="/villa/rooms">
              <span className="brand-cover-card-image">
                <SitePhotograph business="villa" variant="feature" />
              </span>
              <span>
                <small>01 / Villa</small>
                <strong>Explore rooms</strong>
                <em>Discover ↗</em>
              </span>
            </Link>
            <Link href="/restaurant/menu">
              <span className="brand-cover-card-image">
                <SitePhotograph business="restaurant" variant="feature" />
              </span>
              <span>
                <small>02 / Food Hut</small>
                <strong>Explore the menu</strong>
                <em>Discover ↗</em>
              </span>
            </Link>
          </nav>
          <div className="brand-cover-message">
            <p className="brand-overline">Yellow Girl · Sri Lanka</p>
            <h1>
              Stays, food
              <br />
              <em>&amp; beauty.</em>
            </h1>
            <p className="cover-intro">
              Discover the Villa, Food Hut and Cosmetics collection from Yellow Girl.
            </p>
            <div className="cover-actions">
              <Link href="#businesses" className="brand-primary">
                Explore the businesses
              </Link>
              <Link href="/about" className="brand-secondary">
                Our story
              </Link>
            </div>
          </div>
        </div>
      </section>
      <BusinessDirectory />
      {picks.length > 0 && (
        <section className="brand-featured brand-frame" aria-labelledby="brand-featured-heading">
          <div className="brand-featured-heading">
            <p className="brand-overline">Selected from Yellow Girl</p>
            <h2 id="brand-featured-heading">A little closer look.</h2>
            <p>Published rooms, dishes and products from across our three experiences.</p>
          </div>
          <div className="brand-featured-groups">
            {picks.map((group) => (
              <div key={group.title}>
                <div className="brand-featured-group-heading">
                  <h3>{group.title}</h3>
                  <Link href={group.href}>View all ↗</Link>
                </div>
                <div className="brand-featured-items">
                  {group.items.slice(0, 2).map((item) => {
                    const image = item.editorial_images?.find(isPublicImage);
                    return (
                      <Link
                        href={`${group.base}/${item.slug}`}
                        key={item.id}
                        className="brand-featured-item"
                      >
                        <div className="brand-featured-photo">
                          {image ? <EditorialImage image={image} /> : <span>{group.title}</span>}
                        </div>
                        <div>
                          <h4>{item.name}</h4>
                          <ItemPrice
                            regular={group.nightly ? item.regular_nightly_rate : item.regular_price}
                            promotional={
                              group.nightly ? item.promotional_nightly_rate : item.promotional_price
                            }
                            currency={item.currency}
                            nightly={group.nightly}
                          />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      <section className="brand-story-band">
        <div className="brand-frame">
          <h2>One Sri Lankan brand.</h2>
          <div>
            <p>
              Each Yellow Girl business has its own team. Find the right people for a stay, a meal
              or a question about a product.
            </p>
            <Link href="/about">About Yellow Girl</Link>
          </div>
        </div>
      </section>
    </>
  );
}
