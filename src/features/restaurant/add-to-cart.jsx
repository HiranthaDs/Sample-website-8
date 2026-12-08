"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ShoppingBag, X } from "lucide-react";
import { addRestaurantItem, useRestaurantCart } from "./cart-store";

export function AddToCart({ itemId, variantId = "", label = "Add to order", className = "" }) {
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 4500);
    return () => clearTimeout(timer);
  }, [message]);
  return (
    <>
      <button
        type="button"
        className={className || "order-add-button"}
        onClick={() => {
          setMessage(
            addRestaurantItem(itemId, variantId)
              ? "Added to your order"
              : "Your order has 20 different items already",
          );
        }}
      >
        <ShoppingBag size={17} aria-hidden="true" /> {label}
      </button>
      {message && (
        <div className="cart-added-toast" role="status">
          <Check size={17} aria-hidden="true" />
          <span>{message}</span>
          <Link href="/restaurant/cart">View basket</Link>
          <button type="button" aria-label="Dismiss basket message" onClick={() => setMessage("")}>
            <X size={16} />
          </button>
        </div>
      )}
    </>
  );
}

export function RestaurantCartLink() {
  const items = useRestaurantCart();
  const count = items.reduce((total, item) => total + item.quantity, 0);
  return (
    <Link
      href="/restaurant/cart"
      className="restaurant-cart-link"
      aria-label={`Order basket, ${count} items`}
    >
      <ShoppingBag size={19} aria-hidden="true" /> <span>Basket</span> <strong>{count}</strong>
    </Link>
  );
}
