export const metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <article className="section-space">
      <div className="container-shell max-w-3xl">
        <p className="eyebrow">Request-first service</p>
        <h1 className="font-display text-5xl font-black tracking-[-0.06em]">Terms</h1>
        <div className="mt-8 space-y-5 text-[var(--muted)]">
          <p>
            Submitting an order or booking creates a request for staff review. It is not an
            automatic confirmation, reservation, payment, or guarantee of availability.
          </p>
          <p>
            Displayed prices and offers are estimates until staff verify the current item, room,
            date, quantity, guest, and availability details.
          </p>
          <p>
            Business-specific cancellation, fulfillment, accommodation, and product terms will
            appear here only after the owner supplies and approves them.
          </p>
        </div>
      </div>
    </article>
  );
}
