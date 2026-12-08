export const metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <article className="section-space">
      <div className="container-shell max-w-3xl">
        <p className="eyebrow">Customer information</p>
        <h1 className="font-display text-5xl font-black tracking-[-0.06em]">Privacy</h1>
        <div className="mt-8 space-y-5 text-[var(--muted)]">
          <p>
            When you submit an order, booking, or contact request, Yellow Girl saves the contact
            information and request details needed for staff to respond and manage the request.
          </p>
          <p>
            WhatsApp is an optional external service. Opening a WhatsApp link does not mean a
            message was sent or delivered, and the saved request remains separate.
          </p>
          <p>
            Yellow Girl does not request card details, passport scans, or identity documents through
            these website request forms. Marketing consent, if introduced, remains separate and
            optional.
          </p>
          <p>
            Final retention, correction, export, and anonymization policies will be published after
            owner and legal review. This page does not claim compliance that has not been verified.
          </p>
        </div>
      </div>
    </article>
  );
}
