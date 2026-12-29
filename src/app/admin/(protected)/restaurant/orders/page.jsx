import Link from "next/link";
import Tables from "../dine-in/page";
import { BusinessModulePage } from "@/components/admin/business-module-page";
export default async function Orders({ searchParams }) {
  const query = await searchParams;
  return (
    <>
      <header className="settings-page-heading">
        <h1>Orders</h1>
      </header>
      <form role="search">
        <label>
          Find an order
          <input
            type="search"
            name="q"
            maxLength={80}
            placeholder="Order ID, web reference or customer"
            defaultValue={query.q ?? ""}
          />
        </label>
        <button className="settings-section-button">Search</button>
      </form>
      <nav className="menu-category-slides" aria-label="Order channel">
        <Link href="/admin/restaurant/orders">All</Link>
        <Link href="?channel=dine_in">Dine In</Link>
        <Link href="?channel=online">Online</Link>
      </nav>
      <Tables searchParams={Promise.resolve({ ...query, cashier: "1" })} />
      {query.channel !== "dine_in" && (
        <section>
          <h2>Online requests</h2>
          <BusinessModulePage embedded businessCode="restaurant" section="orders" query={query} />
        </section>
      )}
    </>
  );
}
