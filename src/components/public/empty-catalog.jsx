import Link from "next/link";
export function EmptyCatalog({ title, description, href, action }) {
  return (
    <div className="business-empty">
      <h2>{title}</h2>
      <p>{description}</p>
      {href && action && (
        <Link href={href} className="item-return">
          {action}
        </Link>
      )}
    </div>
  );
}
