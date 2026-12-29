import { expect, test } from "@playwright/test";

test("the installable workspace launches at the protected admin entry", async ({
  page,
  request,
  browserName,
}) => {
  await page.goto("/admin/login");
  await expect(page.getByRole("button", { name: "Install app" })).toBeVisible();
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await request.get(href)).json();
  expect(manifest).toMatchObject({ start_url: "/admin", scope: "/admin", display: "standalone" });
  for (const icon of manifest.icons) {
    const img = await request.get(icon.src);
    expect(img.ok()).toBe(true);
    expect(img.headers()["content-type"]).toContain("image/png");
  }
  if (browserName === "chromium") {
    await page.evaluate(() => navigator.serviceWorker.ready);
    const devtools = await page.context().newCDPSession(page);
    expect((await devtools.send("Page.getInstallabilityErrors")).installabilityErrors).toEqual([]);
  }
  await page.goto(manifest.start_url);
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("install help is a bottom sheet on phones and restores focus", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  // A browser without native installation events uses the manual install sheet.
  await page.addInitScript(() =>
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    }),
  );
  await page.goto("/admin/login", { waitUntil: "networkidle" });
  const trigger = page.getByRole("button", { name: "Install app" });
  await trigger.click();
  const sheet = page.getByRole("dialog", { name: "Install Yellow Girl Workspace" });
  const bounds = await sheet.boundingBox();
  expect(Math.abs(bounds.y + bounds.height - 844)).toBeLessThan(2);
  await sheet.getByRole("button", { name: "Done" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(trigger).toBeFocused();
});
