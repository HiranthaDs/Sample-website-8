"use client";

import * as Dialog from "@radix-ui/react-dialog";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { ArrowUpRight, ChevronDown, Menu, ShoppingBag, X } from "lucide-react";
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

export function VillaExploreMenu({ navigation }) {
  return (
    <Dropdown.Root modal={false}>
      <Dropdown.Trigger className="villa-explore-trigger">
        Explore <ChevronDown size={14} aria-hidden="true" />
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content className="villa-explore-panel" sideOffset={14} align="end">
          {navigation.map(([name, path]) => (
            <Dropdown.Item asChild key={path}>
              <Link href={"/villa/" + path}>
                {name}
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </Dropdown.Item>
          ))}
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}

export function ShopMenu({ categoryLinks }) {
  const links = [
    ["All products", "products"],
    ...categoryLinks,
    ["Beauty bundles", "bundles"],
    ["Packages", "packages"],
    ["Gallery", "gallery"],
    ["About Cosmetics", "about"],
  ];
  return (
    <Dropdown.Root modal={false}>
      <Dropdown.Trigger className="shop-menu-trigger">
        Shop all <ChevronDown size={13} aria-hidden="true" />
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content
          className="shop-menu-panel cosmetics-shop-menu"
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
  const cosmetics = base === "/cosmetics";
  const pathname = usePathname();
  return (
    <Dialog.Root>
      <Dialog.Trigger className="menu-trigger" aria-label={label}>
        <Menu size={20} aria-hidden="true" />
        <span>Menu</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="site-menu-backdrop" />
        <Dialog.Content
          className={
            "site-menu-panel theme-" + base.slice(1) + (cosmetics ? " cosmetics-mobile-panel" : "")
          }
          aria-describedby={undefined}
        >
          {cosmetics ? (
            <>
              <div className="site-menu-heading cosmetics-menu-heading">
                <div>
                  <p>Yellow Girl</p>
                  <Dialog.Title>Cosmetics</Dialog.Title>
                </div>
                <Dialog.Close aria-label="Close menu">
                  <X size={22} aria-hidden="true" />
                </Dialog.Close>
              </div>
              <div className="cosmetics-menu-feature">
                <p>The collection</p>
                <h3>Find something made for you.</h3>
                <Dialog.Close asChild>
                  <Link href="/cosmetics/products">
                    Explore products <ArrowUpRight size={18} aria-hidden="true" />
                  </Link>
                </Dialog.Close>
              </div>
              <p className="cosmetics-menu-label">Explore Yellow Girl</p>
              <nav className="cosmetics-menu-links" aria-label={label}>
                {navigation.map(([name, path]) => {
                  const href = path ? base + "/" + path : base;
                  const current = pathname === href || (path && pathname?.startsWith(href + "/"));
                  return (
                    <Dialog.Close asChild key={href}>
                      <Link href={href} aria-current={current ? "page" : undefined}>
                        {name} <ArrowUpRight size={16} aria-hidden="true" />
                      </Link>
                    </Dialog.Close>
                  );
                })}
              </nav>
              {categoryLinks?.length > 0 && (
                <>
                  <p className="cosmetics-menu-label">Shop by category</p>
                  <nav className="cosmetics-menu-categories" aria-label="Cosmetics categories">
                    <BusinessNavLinks base={base} navigation={categoryLinks} closeOnClick />
                  </nav>
                </>
              )}
              <Dialog.Close asChild>
                <Link className="cosmetics-menu-bag" href="/cosmetics/cart">
                  <ShoppingBag size={19} aria-hidden="true" /> View your bag
                  <ArrowUpRight size={17} aria-hidden="true" />
                </Link>
              </Dialog.Close>
            </>
          ) : (
            <>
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
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
