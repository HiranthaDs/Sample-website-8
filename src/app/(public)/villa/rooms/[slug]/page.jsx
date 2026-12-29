import { Recommendations } from "@/components/public/recommendations";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublishedRoom } from "@/lib/data/public";
import { DetailGallery } from "@/components/public/detail-gallery";
import { isPublicImage } from "@/components/public/editorial-image";
import { ItemPrice } from "@/components/public/item-price";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const data = await getPublishedRoom(slug);
  if (!data) return {};
  return {
    title: data.room.name,
    description: data.room.short_description,
    alternates: { canonical: "/villa/rooms/" + slug },
  };
}
export default async function VillaRoomPage({ params }) {
  const { slug } = await params;
  const data = await getPublishedRoom(slug);
  if (!data) notFound();
  const { room, amenities } = data;
  const photos = room.editorial_images?.filter(isPublicImage) ?? [];
  const list = "/villa/rooms#item-" + room.slug;
  return (
    <article className="business-frame item-page">
      <nav aria-label="Breadcrumb" className="item-trail">
        <Link href="/villa">Villa</Link>
        <span aria-hidden="true">/</span>
        <Link href={list}>All rooms</Link>
      </nav>
      <div className={"item-spread" + (photos.length ? "" : " text-only")}>
        <header className="item-name">
          <h1>{room.name}</h1>
          {room.short_description && <p>{room.short_description}</p>}
        </header>
        <DetailGallery images={photos} name={room.name} />
        <div className="item-buy room-book">
          <ItemPrice
            regular={room.regular_nightly_rate}
            promotional={room.promotional_nightly_rate}
            nightly
            currency={room.currency}
          />
          {room.availability_note && <p>{room.availability_note}</p>}
          <Link className="business-action" href={"/villa/booking?room=" + room.slug}>
            Plan a stay
          </Link>
        </div>
        <div className="item-information">
          <section>
            <h2>Room details</h2>
            <dl className="room-facts">
              <div>
                <dt>Capacity</dt>
                <dd>
                  Up to {room.max_guests} {room.max_guests === 1 ? "guest" : "guests"}
                </dd>
              </div>
              <div>
                <dt>Adults</dt>
                <dd>Up to {room.max_adults}</dd>
              </div>
              <div>
                <dt>Children</dt>
                <dd>{room.max_children === 0 ? "Adults only" : "Up to " + room.max_children}</dd>
              </div>
              {room.bed_configuration && (
                <div>
                  <dt>Beds</dt>
                  <dd>{room.bed_configuration}</dd>
                </div>
              )}
              {room.room_size_text && (
                <div>
                  <dt>Room size</dt>
                  <dd>{room.room_size_text}</dd>
                </div>
              )}
            </dl>
          </section>
          {room.description && room.description !== room.short_description && (
            <section>
              <h2>About this room</h2>
              <p>{room.description}</p>
            </section>
          )}
          {(room.amenities || amenities.length > 0) && (
            <section>
              <h2>Amenities</h2>
              {room.amenities && <p>{room.amenities}</p>}
              {amenities.length > 0 && (
                <ul>
                  {amenities.map((a) => (
                    <li key={a.id}>{a.name}</li>
                  ))}
                </ul>
              )}
            </section>
          )}
          <Link className="item-return" href={list}>
            Back to rooms
          </Link>
        </div>
      </div>
      <Recommendations business="villa" item={room} />
    </article>
  );
}
