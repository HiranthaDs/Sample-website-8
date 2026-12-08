import Image from "next/image";
import { EditorialImage } from "./editorial-image";

const folders = { villa: "villa", restaurant: "food-hut", cosmetics: "cosmetics" };
const descriptions = {
  villa: {
    hero: "A warmly lit villa and pool at dusk",
    feature: "An aerial view of palms surrounding a swimming pool",
  },
  restaurant: {
    hero: "Three views of Sri Lankan curries, hoppers on banana leaves, and rice with accompaniments",
    feature: "Hoppers served on banana leaves",
  },
  cosmetics: {
    hero: "Amber pump and dropper bottles in front of a folded fan leaf",
    feature: "Skincare textures arranged with green leaves",
    floral: "Pink orchid flowers against a dark background",
  },
};

export function SitePhotograph({ business, image, variant = "hero", eager = false }) {
  if (image) return <EditorialImage image={image} eager={eager} />;
  const root = "/images/" + folders[business] + "/";
  const hero = variant === "hero";
  return (
    <picture>
      {hero && (
        <source
          media="(max-width: 600px)"
          srcSet={root + "hero-mobile.webp"}
          width={business === "villa" ? 720 : 820}
          height={business === "villa" ? 900 : 480}
        />
      )}
      <Image
        src={variant === "floral" ? "/editorial/cosmetics.webp" : root + variant + ".webp"}
        width={hero ? 1800 : variant === "floral" ? 1100 : 1000}
        height={hero ? (business === "cosmetics" ? 600 : 1000) : variant === "floral" ? 850 : 700}
        alt={"Editorial photograph — " + descriptions[business][variant]}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        unoptimized
      />
    </picture>
  );
}
