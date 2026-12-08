import Link from "next/link";
export function WorkspaceNav({ workspace, businessCode, section }) {
  const base = "/admin/" + businessCode;
  const links = [{ slug: "", label: "Overview" }, ...workspace.modules];
  const entries = links.map(({ slug, label }) => (
    <Link
      key={slug}
      href={slug ? base + "/" + slug : base}
      aria-current={slug === section ? "page" : undefined}
    >
      {label}
    </Link>
  ));
  return (
    <nav aria-label={workspace.name + " workspace"} className="studio-navigation">
      <div className="studio-tabs">{entries}</div>
      <details key={section} className="studio-sections">
        <summary>
          {workspace.name} · {links.find((link) => link.slug === section)?.label ?? "Sections"}
        </summary>
        <div>{entries}</div>
      </details>
    </nav>
  );
}
