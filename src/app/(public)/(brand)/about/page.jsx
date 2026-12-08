import Link from "next/link";
import { directory } from "@/components/brand/business-directory";
import { CoastPhoto } from "@/components/brand/coast-photo";

export const metadata = {
  title: "About Yellow Girl",
  description: "Meet Yellow Girl Villa, Food Hut and Cosmetics in Sri Lanka.",
  alternates: { canonical: "/about" },
};
export default function AboutPage() {
  return (
    <>
      <section className="brand-about brand-frame">
        <div>
          <p className="brand-overline">About us</p>
          <h1>
            Yellow Girl,
            <br />
            <em>Sri Lanka.</em>
          </h1>
          <p>
            Yellow Girl brings together three independent businesses. The Villa team looks after
            stays, Food Hut handles dining, and Cosmetics helps you explore the collection.
          </p>
        </div>
        <CoastPhoto eager />
      </section>
      <section className="brand-teams brand-frame">
        <h2>Find your team</h2>
        {directory.map((b) => (
          <article key={b.code}>
            <h3>
              <Link href={"/" + b.code}>{b.name}</Link>
            </h3>
            <p>{b.description}</p>
            <Link className="team-contact" href={"/" + b.code + "/contact"}>
              Contact {b.name}
            </Link>
          </article>
        ))}
      </section>
    </>
  );
}
