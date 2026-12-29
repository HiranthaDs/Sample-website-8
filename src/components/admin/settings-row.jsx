import Link from "next/link";
import {
  BedDouble,
  Building2,
  CalendarDays,
  ChevronRight,
  CircleUserRound,
  FileText,
  Gift,
  History,
  House,
  Images,
  LayoutGrid,
  MapPin,
  Package,
  Palette,
  Settings2,
  ShoppingBag,
  Sparkles,
  Tags,
  Users,
  Utensils,
  WalletCards,
} from "lucide-react";

const icons = {
  restaurant: Utensils,
  villa: BedDouble,
  cosmetics: Sparkles,
  menu: Utensils,
  rooms: BedDouble,
  products: ShoppingBag,
  offers: Tags,
  bundles: Package,
  packages: Package,
  events: CalendarDays,
  bookings: CalendarDays,
  orders: ShoppingBag,
  website: Palette,
  hero: House,
  gallery: Images,
  about: FileText,
  facilities: Building2,
  categories: LayoutGrid,
  customers: Users,
  location: MapPin,
  activity: History,
  profile: CircleUserRound,
  users: Users,
  invoices: WalletCards,
  overview: LayoutGrid,
  gift: Gift,
};
export function SectionIcon({ name }) {
  const Icon = icons[name] ?? Settings2;
  return (
    <span className="settings-symbol" data-symbol={name} aria-hidden="true">
      <Icon size={21} strokeWidth={1.8} />
    </span>
  );
}
export function SettingsRow({
  href,
  icon,
  label,
  description,
  trailing,
  current,
  onClick,
  target,
}) {
  return (
    <Link
      href={href}
      target={target}
      rel={target === "_blank" ? "noopener" : undefined}
      className="settings-row"
      aria-current={current ? "page" : undefined}
      onClick={onClick}
    >
      <SectionIcon name={icon} />
      <span className="settings-row-copy">
        <strong>{label}</strong>
        {description && <small>{description}</small>}
      </span>
      {trailing}
      <ChevronRight size={18} aria-hidden="true" className="settings-chevron" />
    </Link>
  );
}
