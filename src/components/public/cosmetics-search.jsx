import Form from "next/form";
import { Search } from "lucide-react";

export function CosmeticsSearch({ id, className = "cosmetics-search" }) {
  return (
    <Form
      className={className}
      role="search"
      aria-label="Search the collection"
      action="/cosmetics/products"
    >
      <label className="sr-only" htmlFor={id}>
        Product name or brand
      </label>
      <input
        type="search"
        name="q"
        id={id}
        maxLength={80}
        placeholder="Search products and brands"
      />
      <button type="submit" aria-label="Search the collection">
        <Search size={20} aria-hidden="true" />
      </button>
    </Form>
  );
}
