export const adminPortals = [
  { code: "villa", label: "Villa" },
  { code: "restaurant", label: "Food Hut" },
  { code: "cosmetics", label: "Cosmetics" },
];

export function safeAdminDestination(value) {
  return typeof value === "string" &&
    /^\/admin(?:\/[a-z0-9-]+){0,2}$/.test(value) &&
    !["/admin/login", "/admin/mfa", "/admin/profile"].includes(value)
    ? value
    : "/admin";
}

export function portalForDestination(destination) {
  return adminPortals.find(({ code }) => code === destination?.split("/")[2])?.code ?? null;
}
