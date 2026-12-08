import Link from "next/link";
import { getPublishedEditorial } from "@/features/editorial/public-data";
import { getActiveOffers, getPublishedCatalog, getPublishedRooms } from "@/lib/data/public";
import { businessThemes } from "./business-config";
import { CatalogCard } from "./catalog-card";
import { PromotionCard } from "./promotion-card";
import { SitePhotograph } from "./site-photograph";
import { CampaignCarousel } from "./campaign-carousel";

function HeroCards({ business, cards }) {
  return (
    <nav className="fg-hero-cards" aria-label="Featured paths">
      {cards.map(([label, href], index) => (
        <Link className="fg-hero-card" href={href} key={href}>
          <span className="fg-hero-card-image">
            <SitePhotograph
              business={business}
              variant={index === 0 ? "feature" : business === "cosmetics" ? "floral" : "hero"}
            />
          </span>
          <span className="fg-hero-card-copy">
            <span className="fg-hero-card-count">0{index + 1} / Explore</span>
            <strong>{label}</strong>
            <span className="fg-hero-card-action">
              Discover <span aria-hidden="true">↗</span>
            </span>
          </span>
        </Link>
      ))}
    </nav>
  );
}

function VillaHome({ hero, gallery }) {
  return (
    <>
      <section className="business-hero villa-masthead photo-cover">
        <SitePhotograph business="villa" image={hero?.images?.[0]} eager />
        {!hero?.images?.[0] && <span className="villa-photo-note">Illustrative photograph</span>}
        <div className="fg-hero-content business-frame">
          <HeroCards
            business="villa"
            cards={[
              ["Find your room", "/villa/rooms"],
              ["Plan a stay", "/villa/booking"],
            ]}
          />
          <div className="villa-hero-copy">
            <p className="villa-hero-eyebrow">Yellow Girl Villa / Plan your next stay</p>
            <h1>{hero?.title || "Take your time."}</h1>
            {hero?.description && <p>{hero.description}</p>}
            <div className="villa-hero-actions">
              <Link href="/villa/booking">
                Plan a stay <span aria-hidden="true">↗</span>
              </Link>
              <Link href="/villa/rooms">Rooms</Link>
            </div>
          </div>
        </div>
      </section>
      <section className="villa-journey" aria-label="How to plan your stay">
        <div className="business-frame">
          <span>
            01 <strong>Choose a room</strong>
          </span>
          <span>
            02 <strong>Share your dates</strong>
          </span>
          <span>
            03 <strong>Hear from the team</strong>
          </span>
          <Link href="/villa/booking">
            Begin your request <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>
      <section className="villa-introduction business-frame">
        <div className="villa-introduction-copy">
          <p className="business-kicker">Yellow Girl Villa</p>
          <h2>Plan your stay</h2>
          <p className="visit-intro">
            Compare the rooms by guest capacity, bed configuration and nightly rate. The Villa team
            can help you check your preferred dates.
          </p>
          <nav aria-label="Explore the Villa">
            <Link href="/villa/rooms">Rooms &amp; stays</Link>
            <Link href="/villa/facilities">Facilities</Link>
            <Link href="/villa/packages">Stay packages</Link>
            <Link href="/villa/gallery">Photo gallery</Link>
          </nav>
        </div>
        <div className="villa-introduction-photo">
          <SitePhotograph business="villa" image={gallery?.images?.[0]} variant="feature" />
          {!gallery?.images?.[0] && (
            <span className="villa-photo-note">Illustrative photograph</span>
          )}
        </div>
      </section>
    </>
  );
}

function FoodHome({ hero, items }) {
  return (
    <>
      <section
        className="business-hero food-masthead photo-cover"
        aria-label="Yellow Girl Food Hut"
      >
        <SitePhotograph business="restaurant" image={hero?.images?.[0]} eager />
        <div className="fg-hero-content business-frame">
          <HeroCards
            business="restaurant"
            cards={[
              ["Browse the menu", "/restaurant/menu"],
              ["Dining packages", "/restaurant/packages"],
            ]}
          />
          <div className="food-hero-copy">
            <p className="business-kicker">Yellow Girl Food Hut</p>
            <h1>{hero?.title || "Come hungry."}</h1>
            <p>{hero?.description || "Find your next favorite from the menu."}</p>
            <Link href="/restaurant/menu" className="food-hero-action">
              <span>
                Browse the menu <span aria-hidden="true">↗</span>
              </span>
            </Link>
          </div>
        </div>
      </section>
      <section className="food-introduction business-frame">
        <p className="business-kicker">Yellow Girl Food Hut</p>
        <h2>
          {items.some((item) => item.is_featured) ? "Featured from the menu" : "Explore the menu"}
        </h2>
        <p className="intro-text">
          {hero?.description ||
            "Explore dishes, compare prices and check the kitchen’s ingredient and allergen notes before you choose."}
        </p>
        {items.length > 0 ? (
          <div className="food-featured-items">
            {items.map((item) => (
              <CatalogCard
                key={item.id}
                item={item}
                href={"/restaurant/menu/" + item.slug}
                tone="restaurant"
              />
            ))}
          </div>
        ) : (
          <Link href="/restaurant/menu" className="food-menu-spread">
            <SitePhotograph business="restaurant" variant="feature" />
            <span>View the full menu</span>
          </Link>
        )}
      </section>
      <nav className="dining-links business-frame" aria-label="Plan a visit to Food Hut">
        <Link href="/restaurant/packages">Dining packages</Link>
        <Link href="/restaurant/events">Events</Link>
        <Link href="/restaurant/contact">Contact Food Hut</Link>
      </nav>
    </>
  );
}

const defaultCampaigns = [
  {
    title: "Everyday rituals",
    label: "Explore products",
    href: "/cosmetics/products",
    variant: "hero",
  },
  {
    title: "Beauty bundles",
    label: "Discover bundles",
    href: "/cosmetics/bundles",
    variant: "feature",
  },
];

function BeautyHome({ heroes, offers, bundles }) {
  const campaigns = heroes.length
    ? heroes.map((hero) => ({
        ...defaultCampaigns[0],
        title: hero.title,
        description: hero.description,
        image: hero.images?.[0],
      }))
    : defaultCampaigns;
  const tiles = [
    {
      title: bundles[0]?.title || "The bundle edit",
      href: bundles[0] ? "/cosmetics/bundles/" + bundles[0].id : "/cosmetics/bundles",
      label: "Explore bundles",
      image: bundles[0]?.images?.[0],
      variant: "feature",
    },
    {
      title: offers[0]?.title || "Beauty offers",
      href: offers[0] ? "/cosmetics/offers/" + offers[0].slug : "/cosmetics/offers",
      label: "View offers",
      image: offers[0]?.editorial_images?.[0],
      variant: "floral",
    },
  ];
  return (
    <>
      <CampaignCarousel labels={campaigns.map((campaign) => campaign.title)}>
        {campaigns.map((campaign, i) => (
          <div
            className={"beauty-slide photo-cover" + (campaign.image ? " has-published-photo" : "")}
            key={i}
          >
            <SitePhotograph
              business="cosmetics"
              image={campaign.image}
              variant={campaign.variant}
              eager={i === 0}
            />
            <div className="fg-hero-content business-frame">
              <HeroCards
                business="cosmetics"
                cards={[
                  ["Explore products", "/cosmetics/products"],
                  ["Beauty bundles", "/cosmetics/bundles"],
                ]}
              />
              <div className="beauty-banner-copy">
                <h1>{campaign.title}</h1>
                {campaign.description && <p>{campaign.description}</p>}
                <Link className="beauty-button" href={campaign.href}>
                  {campaign.label}
                </Link>
              </div>
            </div>
          </div>
        ))}
      </CampaignCarousel>
      <nav className="beauty-edits business-frame" aria-label="Explore Cosmetics">
        {tiles.map((tile) => (
          <Link
            key={tile.href}
            href={tile.href}
            className={"beauty-tile photo-cover" + (tile.image ? " has-published-photo" : "")}
          >
            <SitePhotograph business="cosmetics" image={tile.image} variant={tile.variant} />
            <div>
              <h2>{tile.title}</h2>
              <span>{tile.label}</span>
            </div>
          </Link>
        ))}
      </nav>
    </>
  );
}

export async function BusinessHome({ business }) {
  const [heroes, catalogue, offers, supporting] = await Promise.all([
    getPublishedEditorial(business, "hero", business === "cosmetics" ? 3 : 1),
    business === "villa"
      ? getPublishedRooms(true)
      : getPublishedCatalog(
          business,
          business === "restaurant" ? "restaurant_item" : "cosmetics_product",
          true,
        ),
    getActiveOffers(business, true),
    business === "villa"
      ? getPublishedEditorial(business, "gallery", 1)
      : business === "cosmetics"
        ? getPublishedEditorial(business, "bundles", 1)
        : [],
  ]);
  const items = catalogue.items ?? catalogue.rooms;
  const theme = businessThemes[business];
  return (
    <>
      {business === "villa" && <VillaHome hero={heroes[0]} gallery={supporting[0]} />}
      {business === "restaurant" && <FoodHome hero={heroes[0]} items={items} />}
      {business === "cosmetics" && (
        <BeautyHome heroes={heroes} offers={offers} bundles={supporting} />
      )}
      {business === "cosmetics" && (
        <section className="beauty-finder business-frame">
          <h2>Find a product</h2>
          <form
            method="get"
            action="/cosmetics/products"
            role="search"
            aria-label="Search the collection"
          >
            <label className="sr-only" htmlFor="home-product-query">
              Product name
            </label>
            <input
              id="home-product-query"
              type="search"
              name="q"
              maxLength={80}
              placeholder="Search the collection"
            />
            <button type="submit">Search</button>
          </form>
        </section>
      )}
      {business !== "restaurant" && (
        <section className="home-catalogue business-frame">
          <div className="business-section-heading">
            <div>
              <p className="business-kicker">Selected from {theme.name}</p>
              <h2>
                {items.some((item) => item.is_featured)
                  ? business === "villa"
                    ? "Featured rooms"
                    : "Featured products"
                  : business === "villa"
                    ? "Explore rooms"
                    : "Explore products"}
              </h2>
            </div>
            <Link href={theme.primary[1]}>View all</Link>
          </div>
          {items.length ? (
            <div className="business-card-grid">
              {items.map((item) => (
                <CatalogCard
                  key={item.id}
                  tone={business}
                  href={theme.primary[1] + "/" + item.slug}
                  item={item}
                />
              ))}
            </div>
          ) : (
            <div className="home-catalogue-empty">
              <p>
                {business === "villa"
                  ? "Rooms will appear here when they are published."
                  : "Products will appear here when they are published."}
              </p>
              <Link href={theme.primary[1]}>
                Explore {business === "villa" ? "the Villa" : "Cosmetics"} ↗
              </Link>
            </div>
          )}
        </section>
      )}
      {offers.length > 0 && (
        <section className="home-catalogue business-frame">
          <div className="business-section-heading">
            <h2>Current offers</h2>
            <Link href={"/" + business + "/offers"}>View all offers</Link>
          </div>
          <div className="business-card-grid">
            {offers.map((offer) => (
              <PromotionCard key={offer.id} record={offer} section="offers" business={business} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
