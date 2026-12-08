import Link from "next/link";
import { BusinessPageHeading } from "@/components/public/business-page-heading";

import { getPublishedRoom, getPublishedRooms } from "@/lib/data/public";
import { publicEnv } from "@/lib/env/public";
import { StayForm } from "@/features/villa/stay-form";

export const metadata = { title: "Plan a Villa Stay", alternates: { canonical: "/villa/booking" } };

export default async function VillaBookingPage({ searchParams }) {
  const query = await searchParams;
  const result =
    typeof query?.room === "string" && /^[a-z0-9-]{1,120}$/.test(query.room)
      ? await getPublishedRoom(query.room)
      : null;
  const { rooms } = await getPublishedRooms();
  return (
    <>
      <BusinessPageHeading
        business="villa"
        title="Plan a stay"
        image={result?.room.editorial_images?.[0]}
        description={
          result
            ? "Ask the Villa team about " + result.room.name + " for your dates."
            : "Contact the Villa team to check availability for your dates."
        }
      />
      <div className="business-frame business-page-body stay-page">
        {rooms.length ? (
          <StayForm
            rooms={rooms.map(({ id, name, max_guests }) => ({ id, name, max_guests }))}
            selectedRoom={result?.room.id}
            siteKey={publicEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
          />
        ) : (
          <p>
            Room requests are not available right now. Please explore our rooms and try again later.
          </p>
        )}
        <aside className="stay-aside">
          <p className="stay-kicker">Good to know</p>
          <h2>A considered stay starts here.</h2>
          <p>
            Your dates are an inquiry until the team confirms a room. Requests from other platforms
            may affect availability.
          </p>
          <p>
            No payment is taken here. If you continue on WhatsApp, your request is already saved in
            our system.
          </p>
          <Link href="/villa/rooms" className="business-action business-action-secondary">
            Explore rooms
          </Link>
        </aside>
      </div>
    </>
  );
}
