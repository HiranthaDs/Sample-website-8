import Image from "next/image";

import { publicBucket } from "@/features/editorial/config";
import { publicEnv } from "@/lib/env/public";

export function isPublicImage(image) {
  return (
    image?.bucket === publicBucket &&
    typeof image.path === "string" &&
    /^[0-9a-f-]{36}\/[0-9a-f-]{36}\/1\/main\.(webp|jpg)$/.test(image.path) &&
    Number(image.width) > 0 &&
    Number(image.height) > 0
  );
}

export function EditorialImage({ image, className, eager = false }) {
  if (!isPublicImage(image)) return null;

  return (
    <Image
      alt={image.alt}
      src={
        new URL(
          "/storage/v1/object/public/" + publicBucket + "/" + image.path,
          publicEnv.NEXT_PUBLIC_SUPABASE_URL,
        ).href
      }
      width={image.width}
      height={image.height}
      className={className}
      unoptimized
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : undefined}
    />
  );
}

export function ImageGallery({ images, className = "", eager = false }) {
  const photos = images?.filter(isPublicImage) ?? [];
  if (!photos.length) return null;

  return (
    <div className={"editorial-gallery " + className}>
      {photos.map((image, index) => (
        <figure key={image.path + "-" + index}>
          <EditorialImage image={image} eager={eager && index === 0} />
        </figure>
      ))}
    </div>
  );
}
