import Link from "next/link";
import { notFound } from "next/navigation";
import { getActiveOffers, getPublishedLocation } from "@/lib/data/public";
import { getPublishedEditorial, publishedInclusions } from "@/features/editorial/public-data";
import { formatCurrency, formatDate } from "@/lib/utils";
import { businessThemes } from "./business-config";
import { promotionNames, promotionValue } from "./promotion-card";
import { DetailGallery } from "./detail-gallery";
import { isPublicImage } from "./editorial-image";

async function lookup(business, section, slug) {
  if (
    !Object.hasOwn(promotionNames, section) ||
    !businessThemes[business].navigation.some(([, path]) => path === section)
  )
    return null;
  if (section === "offers")
    return /^[a-z0-9-]{1,160}$/.test(slug)
      ? (await getActiveOffers(business, false, slug))[0]
      : null;
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(slug)) return null;
  return (await getPublishedEditorial(business, section, 1, slug))[0];
}
export async function promotionMetadata(business, params) {
  const { section, slug } = await params;
  const record = await lookup(business, section, slug);
  if (!record) return {};
  return {
    title: record.title,
    description: (record.short_description || record.description)?.slice(0, 180),
    alternates: { canonical: "/" + business + "/" + section + "/" + slug },
  };
}
export async function PromotionDetail({ business, params }) {
  const { section, slug } = await params;
  const record = await lookup(business, section, slug);
  if (!record) notFound();
  const [location, included] = await Promise.all([
    getPublishedLocation(business),
    publishedInclusions(business, record.contents),
  ]);
  const base = "/" + business;
  const list = base + "/" + section + "#item-" + record.id;
  const theme = businessThemes[business];
  const images = (record.editorial_images ?? record.images ?? []).filter(isPublicImage);
  const value = promotionValue(record);
  const facts = [
    record.event_at && ["When", formatDate(record.event_at, { timeStyle: "short" })],
    record.ends_at &&
      record.ends_at !== "infinity" && ["Ends", formatDate(record.ends_at, { timeStyle: "short" })],
    record.minimum_nights != null && [
      "Minimum stay",
      record.minimum_nights + (record.minimum_nights === 1 ? " night" : " nights"),
    ],
    record.minimum_quantity != null && ["Minimum quantity", record.minimum_quantity],
    record.minimum_value != null && ["Minimum spend", formatCurrency(record.minimum_value)],
  ].filter(Boolean);
  return (
    <article className="business-frame item-page">
      <nav className="item-trail" aria-label="Breadcrumb">
        <Link href={base}>{theme.name}</Link>
        <span aria-hidden="true">/</span>
        <Link href={list}>All {section}</Link>
      </nav>
      <div className={"item-spread" + (images.length ? "" : " text-only")}>
        <header className="item-name">
          <p className="entry-label">{promotionNames[section]}</p>
          <h1>{record.title}</h1>
          {record.short_description && <p>{record.short_description}</p>}
        </header>
        <DetailGallery images={images} name={record.title} />
        <div className="item-buy">
          {value && <p className="promotion-value">{value}</p>}
          <Link className="business-action" href={base + "/contact"}>
            Contact {theme.name}
          </Link>
          {!location && (
            <p className="item-reference">Contact information is awaiting publication.</p>
          )}
        </div>
        <div className="item-information">
          {facts.length > 0 && (
            <dl className="room-facts">
              {facts.map(([label, v]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          )}
          {record.description && record.description !== record.short_description && (
            <section>
              <h2>About this {promotionNames[section].toLowerCase()}</h2>
              <p>{record.description}</p>
            </section>
          )}
          {included.length > 0 && (
            <section>
              <h2>Included in this {promotionNames[section].toLowerCase()}</h2>
              <ul>
                {included.map((line) => (
                  <li key={line.id}>
                    {line.quantity} &times;{" "}
                    <Link className="underline" href={theme.primary[1] + "/" + line.slug}>
                      {line.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {record.terms && (
            <section>
              <h2>{section === "offers" ? "Offer terms" : "Inclusions and terms"}</h2>
              <p>{record.terms}</p>
            </section>
          )}
          <Link className="item-return" href={list}>
            Back to {section}
          </Link>
        </div>
      </div>
    </article>
  );
}
