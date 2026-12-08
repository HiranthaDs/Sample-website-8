"use client";

import * as Dialog from "@radix-ui/react-dialog";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { ChevronDown, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function BusinessNavLinks({ base, navigation, closeOnClick = false }) {
  const pathname = usePathname();
  return navigation.map(([name, path]) => {
    const href = path ? base + "/" + path : base;
    const current = pathname === href || (path && pathname?.startsWith(href + "/"));
    const link = (
      <Link key={href} href={href} aria-current={current ? "page" : undefined}>
        {name}
      </Link>
    );
    return closeOnClick ? (
      <Dialog.Close asChild key={href}>
        {link}
      </Dialog.Close>
    ) : (
      link
    );
  });
}

export function ShopMenu({ categoryLinks }) {
  const links = [["All products", "products"], ...categoryLinks, ["Beauty bundles", "bundles"]];
  return (
    <Dropdown.Root modal={false}>
      <Dropdown.Trigger className="shop-menu-trigger">
        Shop all <ChevronDown size={13} aria-hidden="true" />
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content
          className="shop-menu-panel"
          sideOffset={3}
          align="start"
          aria-label="Shop cosmetics"
        >
          {links.map(([name, path]) => (
            <Dropdown.Item asChild key={path}>
              <Link href={"/cosmetics/" + path}>{name}</Link>
            </Dropdown.Item>
          ))}
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}

export function BusinessMobileMenu({ base, label, navigation, categoryLinks }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger className="menu-trigger" aria-label={label}>
        <Menu size={20} aria-hidden="true" />
        <span>Menu</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="site-menu-backdrop" />
        <Dialog.Content
          className={"site-menu-panel theme-" + base.slice(1)}
          aria-describedby={undefined}
        >
          <div className="site-menu-heading">
            <Dialog.Title>{label}</Dialog.Title>
            <Dialog.Close aria-label="Close menu">
              <X size={24} aria-hidden="true" />
            </Dialog.Close>
          </div>
          <nav aria-label={label}>
            <BusinessNavLinks base={base} navigation={navigation} closeOnClick />
            {categoryLinks?.length > 0 && (
              <>
                <h3 className="mobile-category-heading">Shop by category</h3>
                <BusinessNavLinks base={base} navigation={categoryLinks} closeOnClick />
              </>
            )}
          </nav>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
