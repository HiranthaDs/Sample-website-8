import Image from "next/image";
import { MessageCircle } from "lucide-react";
import { CosmeticsCartLink } from "@/features/cosmetics/basket";
import Link from "next/link";
import "./catalogue.css";
import { getPublishedCategories } from "@/lib/data/public";
import { businessThemes } from "./business-config";
import { BusinessMobileMenu, BusinessNavLinks, ShopMenu } from "./business-mobile-menu";
import { RestaurantCartLink } from "@/features/restaurant/add-to-cart";
import { PublicFooter } from "./public-footer";
import { CosmeticsSearch } from "./cosmetics-search";

function Wordmark({ base, theme }) {
  return (
    <Link
      href={base}
      className="business-wordmark"
      aria-label={"Yellow Girl " + theme.name + " home"}
    >
      <Image
        className="portal-mark"
        src={"/brands" + base + ".webp"}
        width={90}
        height={44}
        alt=""
      />
    </Link>
  );
}

function VillaHeader({ base, theme }) {
  return (
    <header className="business-header villa-header">
      <div className="business-frame">
        <BusinessMobileMenu
          base={base}
          label="Villa navigation"
          navigation={[["Home", ""], ...theme.navigation, ["Plan a stay", "booking"]]}
        />
        <Wordmark base={base} theme={theme} />
        <nav className="business-navigation villa-desktop-nav" aria-label="Villa sections">
          <BusinessNavLinks base={base} navigation={theme.navigation.slice(0, 4)} />
        </nav>
        <Link href="/villa/booking" className="villa-stay-link">
          <span className="villa-stay-full">Plan a stay</span>
          <span className="villa-stay-short">Stay</span>
        </Link>
      </div>
    </header>
  );
}

function RestaurantHeader({ base, theme }) {
  return (
    <header className="business-header food-header">
      <div className="business-frame">
        <Wordmark base={base} theme={theme} />
        <nav className="business-navigation" aria-label="Food Hut navigation">
          <BusinessNavLinks
            base={base}
            navigation={theme.navigation.filter(([label]) =>
              ["Home", "Menu", "Packages", "Offers", "Contact"].includes(label),
            )}
          />
        </nav>
        <RestaurantCartLink />
        <BusinessMobileMenu base={base} label="Food Hut navigation" navigation={theme.navigation} />
      </div>
    </header>
  );
}

async function CosmeticsHeader({ base, theme }) {
  const categories = await getPublishedCategories("cosmetics");
  const categoryLinks = categories.map((category) => [
    category.name,
    "products?category=" + encodeURIComponent(category.slug),
  ]);
  const navigation = [["Home", ""], ...theme.navigation, ["Contact", "contact"]];
  return (
    <header className="cosmetics-masthead">
      <div className="cosmetics-masthead-main business-frame">
        <BusinessMobileMenu
          base={base}
          label="Cosmetics navigation"
          navigation={navigation}
          categoryLinks={categoryLinks}
        />
        <Link className="cosmetics-logo" href={base} aria-label="Yellow Girl Cosmetics home">
          <Image
            className="portal-mark"
            src={"/brands" + "/cosmetics" + ".webp"}
            width={90}
            height={44}
            alt=""
          />
        </Link>
        <nav className="cosmetics-nav" aria-label="Browse Cosmetics">
          <ShopMenu categoryLinks={categoryLinks} />
          <BusinessNavLinks
            base={base}
            navigation={theme.navigation.filter(([, path]) =>
              ["bundles", "offers", "agents"].includes(path),
            )}
          />
        </nav>
        <CosmeticsSearch id="header-product-query" />
        <CosmeticsCartLink />
      </div>
    </header>
  );
}

const headers = { villa: VillaHeader, restaurant: RestaurantHeader, cosmetics: CosmeticsHeader };

export function BusinessLayout({ business, children }) {
  const theme = businessThemes[business];
  const base = "/" + business;
  const Header = headers[business];
  return (
    <div className={"business-site theme-" + business}>
      <Header base={base} theme={theme} />
      <main id="main-content">{children}</main>
      {business === "villa" && (
        <Link href="/villa/contact" className="villa-contact-link">
          <span>Contact</span>
          <MessageCircle size={18} aria-hidden="true" />
        </Link>
      )}
      {business === "cosmetics" && (
        <a
          className="cosmetics-whatsapp-float"
          href="https://wa.me/94766934960"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat with Yellow Girl Cosmetics on WhatsApp"
        >
          <span className="cosmetics-whatsapp-dot" aria-hidden="true" />
          <span>WhatsApp</span>
        </a>
      )}
      <PublicFooter business={business} />
    </div>
  );
}
