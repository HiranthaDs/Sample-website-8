import { Films } from "@/features/cosmetics/films";
import { CosmeticsAgents } from "@/features/cosmetics/agents";
import { ArrowRight, ArrowUpRight, Globe2 } from "lucide-react";
import { Suspense } from "react";
import { LoadingSurface } from "@/components/ui/loading-surface";
import Link from "next/link";
import {
  catalogOfferPhoto,
  getPublishedEditorial,
  publishedInclusions,
} from "@/features/editorial/public-data";
import {
  getPublishedCategories,
  getActiveOffers,
  getPublishedCatalog,
  getPublishedRooms,
} from "@/lib/data/public";
import { businessThemes } from "./business-config";
import { EditorialImage, isPublicImage } from "./editorial-image";
import { CatalogCard } from "./catalog-card";
import { PromotionCard } from "./promotion-card";
import { SitePhotograph } from "./site-photograph";
import { CampaignCarousel } from "./campaign-carousel";
import { CosmeticsSearch } from "./cosmetics-search";

function HeroCards({ business, cards }) {
  return (
    <nav className="fg-hero-cards" aria-label="Featured paths">
      {cards.map(([label, href, image], index) => (
        <Link className="fg-hero-card" href={href} key={href}>
          <span className="fg-hero-card-image">
            {(image || business !== "cosmetics" || index === 0) && (
              <SitePhotograph
                image={image}
                business={business}
                variant={index === 0 ? "feature" : business === "cosmetics" ? "floral" : "hero"}
              />
            )}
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

function HeroSlides({ business, hero, render }) {
  const photos = (hero?.images ?? []).filter(isPublicImage).slice(0, 3);
  const slides = photos.length ? photos : [null];
  return (
    <CampaignCarousel
      business={business}
      labels={slides.map((image) => image?.alt || businessThemes[business].name)}
    >
      {slides.map((image, index) => render(image, index))}
    </CampaignCarousel>
  );
}

function VillaHome({ hero, gallery }) {
  return (
    <>
      <HeroSlides
        business="villa"
        hero={hero}
        render={(image, index) => (
          <section key={index} className="business-hero villa-masthead photo-cover">
            <SitePhotograph business="villa" image={image} eager={index === 0} />
            {!hero?.images?.[0] && (
              <span className="villa-photo-note">Illustrative photograph</span>
            )}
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
        )}
      />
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
      <HeroSlides
        business="restaurant"
        hero={hero}
        render={(image, index) => (
          <section
            key={index}
            className="business-hero food-masthead photo-cover"
            aria-label="Yellow Girl Food Hut"
          >
            <SitePhotograph business="restaurant" image={image} eager={index === 0} />
            <div className="fg-hero-content business-frame">
              <HeroCards
                business="restaurant"
                cards={[
                  ["Browse the menu", "/restaurant/menu"],
                  ["Dining packages", "/restaurant/packages"],
                ]}
              />
              <div className="food-hero-copy">
                <p className="food-welcome" lang="si">
                  ආයුබෝවන්
                </p>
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
        )}
      />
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

async function BeautyHome({ heroes, offers, bundles, items }) {
  const categories = await getPublishedCategories("cosmetics");
  const hero = heroes[0];
  const bundle = bundles[0];
  const offer = offers[0];
  const [included, targetPhoto] = await Promise.all([
    publishedInclusions("cosmetics", bundle?.contents),
    offer?.editorial_images?.find(isPublicImage) ?? catalogOfferPhoto(offer),
  ]);
  const bundlePhoto = included.flatMap((line) => line.editorial_images ?? []).find(isPublicImage);
  const tiles = [
    bundle && {
      title: bundle.title,
      href: "/cosmetics/bundles",
      label: "Explore bundles",
      image: bundlePhoto,
    },
    offer && {
      title: offer.title,
      href: "/cosmetics/offers",
      label: "View offers",
      image: targetPhoto,
    },
  ].filter(Boolean);
  return (
    <>
      <div className="beauty-front business-frame">
        <HeroSlides
          business="cosmetics"
          hero={hero}
          render={(image, index) => (
            <section
              className={
                "beauty-editorial business-hero" + (image ? " beauty-published-cover" : "")
              }
              key={index}
            >
              <div className="beauty-editorial-media">
                <SitePhotograph business="cosmetics" image={image} eager={index === 0} />
              </div>
              <div className="beauty-editorial-copy">
                <p className="beauty-hero-kicker">Yellow Girl / Cosmetics</p>
                <h1>{hero?.title || "The beauty collection."}</h1>
                {hero?.description && <p>{hero.description}</p>}
                <Link className="cosmetics-cover-action" href="/cosmetics/products">
                  Explore products <ArrowRight size={17} aria-hidden="true" />
                </Link>
              </div>
              <a className="beauty-scroll-cue" href="#explore-products">
                Scroll to explore <span aria-hidden="true">↓</span>
              </a>
            </section>
          )}
        />
      </div>
      <section
        className="cosmetics-mobile-discovery business-frame"
        aria-label="Find Cosmetics products"
      >
        <p>What are you looking for?</p>
        <CosmeticsSearch id="mobile-product-query" />
      </section>
      <section className="beauty-worldwide business-frame" aria-labelledby="beauty-worldwide-title">
        <span className="beauty-worldwide-icon" aria-hidden="true">
          <Globe2 size={21} strokeWidth={1.6} />
        </span>
        <div>
          <h2 id="beauty-worldwide-title">We deliver abroad.</h2>
          <p>See available country agents for delivery details.</p>
        </div>
        <Link href="/cosmetics/agents">
          Contact your country agent <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </section>
      <section id="explore-products" className="business-frame home-catalogue">
        <div className="business-section-heading">
          <h2>Explore products</h2>
          <Link href="/cosmetics/products">View all</Link>
        </div>
        <div className="business-card-grid">
          {items.map((item) => (
            <CatalogCard
              key={item.id}
              item={item}
              tone="cosmetics"
              href={"/cosmetics/products/" + item.slug}
            />
          ))}
        </div>
        {!items.length && <p>The collection is being prepared.</p>}
      </section>
      <section className="beauty-reasons" aria-labelledby="beauty-reasons-title">
        <div className="business-frame beauty-reasons-inner">
          <div className="beauty-reasons-intro">
            <p className="beauty-reasons-kicker">Why Yellow Girl</p>
            <h2 id="beauty-reasons-title">A clearer way to explore beauty.</h2>
            <p>
              Find the details you need, choose how you want to order, and reach the Cosmetics team
              when you have a question.
            </p>
            <Link href="/cosmetics/products">
              Explore the collection <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
          </div>
          <div className="beauty-reason-list">
            <div>
              <span>01</span>
              <h3>See what you are choosing</h3>
              <p>Browse product photos, prices, options, and the details supplied for each item.</p>
            </div>
            <div>
              <span>02</span>
              <h3>Order your way</h3>
              <p>Order one product directly or gather several in your bag before checkout.</p>
            </div>
            <div>
              <span>03</span>
              <h3>Get in touch</h3>
              <p>Ask the Cosmetics team a question or find a country agent where one is listed.</p>
            </div>
          </div>
        </div>
      </section>
      {categories.length > 0 && (
        <nav className="beauty-category-grid business-frame" aria-label="Shop by category">
          {categories.map((category) => (
            <Link
              key={category.id}
              href={"/cosmetics/products?category=" + encodeURIComponent(category.slug)}
            >
              {category.editorial_images?.[0] && (
                <EditorialImage image={category.editorial_images[0]} />
              )}
              <span>
                {category.name} <ArrowUpRight size={18} aria-hidden="true" />
              </span>
            </Link>
          ))}
        </nav>
      )}
      {tiles.length > 0 && (
        <nav className="cosmetics-promos business-frame" aria-label="Explore Cosmetics">
          {tiles.map((tile) => (
            <Link key={tile.href} href={tile.href} className="cosmetics-promo">
              {tile.image && <EditorialImage image={tile.image} />}
              <div>
                <h2>{tile.title}</h2>
                <span>
                  {tile.label} <ArrowUpRight size={16} aria-hidden="true" />
                </span>
              </div>
            </Link>
          ))}
        </nav>
      )}
      <Films />
      <CosmeticsAgents />
    </>
  );
}

async function BusinessHomeContent({ business }) {
  const [heroes, catalogue, offers, supporting] = await Promise.all([
    getPublishedEditorial(business, "hero", 1),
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
        <BeautyHome heroes={heroes} offers={offers} bundles={supporting} items={items} />
      )}
      {business === "villa" && (
        <section className="home-catalogue business-frame">
          <div className="business-section-heading">
            <div>
              <p className="business-kicker">Selected from {theme.name}</p>
              <h2>{items.some((item) => item.is_featured) ? "Featured rooms" : "Explore rooms"}</h2>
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
              <p>Rooms will appear here when they are published.</p>
              <Link href={theme.primary[1]}>Explore the Villa ↗</Link>
            </div>
          )}
        </section>
      )}
      {business !== "cosmetics" && offers.length > 0 && (
        <section className="home-catalogue business-frame">
          <div className="business-section-heading">
            <h2>Current offers</h2>
            <Link href={"/" + business + "/offers"}>View all offers</Link>
          </div>
          <div className={business === "restaurant" ? "food-specials" : "business-card-grid"}>
            {offers.map((offer) => (
              <PromotionCard key={offer.id} record={offer} section="offers" business={business} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

export function BusinessHome({ business }) {
  return (
    <Suspense fallback={<LoadingSurface layout="hero" />}>
      <BusinessHomeContent business={business} />
    </Suspense>
  );
}
