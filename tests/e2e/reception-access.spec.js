import { expect, test } from "@playwright/test";

test("anonymous visitors cannot open saved Villa invoices", async ({ page }) => {
  await page.goto("/admin/villa/invoices?inquiry=b0000000-0000-4000-8000-000000000001");
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("reception writes and invoice issuance require an authorized session", async ({
  request,
  baseURL,
}) => {
  for (const path of [
    "/api/admin/villa/bookings",
    "/api/admin/villa/invoices",
    "/api/admin/restaurant/invoices",
    "/api/admin/cosmetics/invoices",
  ]) {
    const response = await request.post(path, {
      headers: { Origin: new URL(baseURL).origin },
      data: { inquiry: "b0000000-0000-4000-8000-000000000001" },
    });
    expect(response.status()).toBe(403);
    const result = await response.json();
    expect(result.error).toBeTruthy();
    expect(result.id).toBeUndefined();
  }
});

test("Food Hut and Cosmetics invoice pages require sign-in", async ({ page }) => {
  for (const business of ["restaurant", "cosmetics"]) {
    await page.goto(`/admin/${business}/invoices?order=e0000000-0000-4000-8000-000000000001`);
    await expect(page).toHaveURL(/\/admin\/login/);
  }
});
