"use client";
import { usePathname } from "next/navigation";
export function RouteFrame({ children, shell }) {
  const path = usePathname();
  return path === "/admin/restaurant/kitchen" ? children : shell;
}
