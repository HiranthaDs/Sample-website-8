import Image from "next/image";

export function CoastPhoto({ eager = false }) {
  return (
    <picture className="coast-photo">
      <source
        media="(max-width: 640px)"
        srcSet="/images/brand/coast-mobile.webp"
        width={750}
        height={1000}
      />
      <Image
        src="/images/brand/coast.webp"
        width={1800}
        height={1000}
        alt="Waves tracing the palm-lined shore at Mirissa Beach in the evening light"
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        unoptimized
      />
    </picture>
  );
}
