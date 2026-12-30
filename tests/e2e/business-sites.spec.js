import { expect, test } from "@playwright/test";

test("admin login opens the chosen business on one sign-in screen", async ({ page }) => {
  await page.goto("/admin/login");
  await expect(page.getByRole("heading", { name: "Choose your portal" })).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toHaveCount(0);

  for (const name of ["Villa", "Food Hut", "Cosmetics"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page.getByRole("heading", { name: name + " sign-in" })).toBeVisible();
    await expect(page.getByLabel("Email address")).toBeVisible();
    const password = page.getByLabel("Password", { exact: true });
    await expect(password).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(password).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Change portal" }).click();
  }

  await page.goto("/admin/restaurant/menu");
  await expect(page).toHaveURL(/\/admin\/login\?next=/);
  await expect(page.getByRole("heading", { name: "Food Hut sign-in" })).toBeVisible();
});

test("business pages use their own navigation and Cosmetics theme, and fit mobile widths", async ({
  page,
}) => {
  const entries = [
    ["restaurant", "Food Hut", "Browse the menu", "/restaurant/menu", "The menu"],
    ["villa", "Villa", "Rooms", "/villa/rooms", "Rooms"],
    ["cosmetics", "Cosmetics", "Explore products", "/cosmetics/products", "The collection"],
  ];
  const colors = {};
  for (const [slug, name, action, path, title] of entries) {
    await page.goto("/" + slug);
    const root = page.locator(".business-site");
    colors[slug] = await root.evaluate((element) => getComputedStyle(element).backgroundColor);
    await expect(page.getByRole("link", { name: "Yellow Girl " + name + " home" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.locator(".business-hero").getByRole("link", { name: action, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(path + "$"));
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  }
  expect(colors.restaurant).toBe("rgb(247, 243, 229)");
  expect(colors.restaurant).not.toBe(colors.villa);
  expect(colors.cosmetics).toBe("rgb(255, 255, 255)");
  expect(colors.cosmetics).not.toBe(colors.villa);
});

test("public promotions stay separated by business and the editor rejects anonymous posts", async ({
  request,
}) => {
  for (const url of [
    "/restaurant/packages",
    "/restaurant/events",
    "/villa/offers",
    "/villa/events",
    "/cosmetics/bundles",
  ]) {
    expect((await request.get(url)).status()).toBe(200);
  }
  expect((await request.get("/restaurant/bundles")).status()).toBe(404);
  const base = new URL((await request.get("/admin/login")).url()).origin;
  const endpoint = "/api/admin/editorial/restaurant/menu";
  expect((await request.post(endpoint, { headers: { origin: base } })).status()).toBe(403);
  expect(
    (await request.post(endpoint, { headers: { origin: "https://example.test" } })).status(),
  ).toBe(403);
});

test("Villa navigation supports the keyboard and restores focus", async ({ page }) => {
  await page.goto("/villa");
  const trigger = page.getByRole("button", { name: "Villa navigation" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("dialog", { name: "Villa navigation" });
  await expect(menu.getByRole("link", { name: "Rooms", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("Villa stay request checks dates and keeps progress when editing", async ({ page }) => {
  await page.goto("/villa/booking", { waitUntil: "networkidle" });
  if (!(await page.getByLabel("Room preference").count())) test.skip();
  const checkIn = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  const checkOut = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);
  await page.getByLabel("Check in").fill(checkIn);
  await expect(page.getByLabel("Check in")).toHaveValue(checkIn);
  await page.getByLabel("Check out").fill(checkOut);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Full name")).toBeVisible();
  await page.getByRole("button", { name: "Edit stay" }).click();
  await expect(page.getByLabel("Check in")).toHaveValue(checkIn);
  await expect(page.getByLabel("Check out")).toHaveValue(checkOut);
});

test("Villa dates wait for the interactive form before accepting input", async ({ page }) => {
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.goto("/villa/booking", { waitUntil: "domcontentloaded" });
  if (!(await page.getByLabel("Room preference").count())) test.skip();
  await expect(page.getByLabel("Check in")).toBeDisabled();
  await expect(page.getByLabel("Check out")).toBeDisabled();
  await expect(page.getByRole("button", { name: "Continue", exact: true })).toBeDisabled();
});

test("Villa calendar chooses a range and country search saves an international phone", async ({
  page,
}) => {
  await page.goto("/villa/booking", { waitUntil: "networkidle" });
  if (!(await page.getByLabel("Room preference").count())) test.skip();
  await page.getByRole("button", { name: "Next month" }).click();
  const days = page.locator(".stay-calendar-grid button:not([disabled])");
  const arrival = await days.nth(0).getAttribute("aria-label");
  const departure = await days.nth(2).getAttribute("aria-label");
  await days.nth(0).click();
  await days.nth(2).click();
  await expect(page.getByRole("button", { name: arrival })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: departure })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: /Choose country calling code/ }).click();
  const dialog = page.getByRole("dialog", { name: "Choose phone country" });
  await dialog.getByRole("searchbox", { name: "Search countries" }).fill("United States");
  await dialog
    .getByRole("button", { name: /United States/ })
    .first()
    .click();
  await page.getByLabel("WhatsApp / phone number").fill("2025550123");
  await expect(page.locator('input[name="phone"]')).toHaveValue("+12025550123");
});

test("Cosmetics campaigns, category navigation and product sorting work", async ({
  page,
  isMobile,
}) => {
  await page.goto("/cosmetics");
  await expect(page.locator(".beauty-editorial h1")).toBeVisible();
  const hero = page.locator(".beauty-campaign");
  if (await hero.count()) await expect(hero.locator("img").first()).toBeVisible();
  const dots = hero.locator(".campaign-dots button");
  if ((await dots.count()) > 1) {
    await dots.nth(1).click();
    await expect(dots.nth(1)).toHaveAttribute("aria-pressed", "true");
    await dots.first().click();
    await expect(dots.first()).toHaveAttribute("aria-pressed", "true");
  }
  if (isMobile) {
    await page.getByRole("button", { name: "Cosmetics navigation" }).click();
    await page.getByRole("dialog").getByRole("link", { name: "Products", exact: true }).click();
  } else {
    await page.getByRole("button", { name: "Shop all" }).click();
    await page.getByRole("menuitem", { name: "All products" }).click();
  }
  await expect(page).toHaveURL(/\/cosmetics\/products$/);
  await page.getByLabel("Sort by").selectOption("price-high");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/sort=price-high/);
  const search = page.getByRole("search", { name: "Search products" });
  await search.getByRole("searchbox").fill("qa-no-match");
  await search.getByRole("button").click();
  await expect(page.getByRole("heading", { name: "No matches found" })).toBeVisible();
  expect(new URL(page.url()).searchParams.get("sort")).toBe("price-high");
});

test("Cosmetics mobile search follows the hero and finds products", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/cosmetics");
  await expect(page.locator(".beauty-editorial img")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const positions = await page.evaluate(() => ({
    heroBottom: document.querySelector(".beauty-editorial").getBoundingClientRect().bottom,
    searchTop: document.querySelector(".cosmetics-mobile-discovery").getBoundingClientRect().top,
  }));
  expect(positions.searchTop).toBeGreaterThanOrEqual(positions.heroBottom - 1);
  await expect(page.locator(".cosmetics-masthead .cosmetics-search")).toBeHidden();
  await expect(
    page.getByRole("heading", { name: "A clearer way to explore beauty." }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Chat with Yellow Girl Cosmetics on WhatsApp/ }),
  ).toHaveAttribute("href", "https://wa.me/94766934960");

  const search = page.getByRole("search", { name: "Search the collection" });
  await search.getByRole("searchbox").fill("qa-no-match");
  await search.getByRole("button").click();
  await expect(page.getByRole("heading", { name: "No matches found" })).toBeVisible();
  await expect(page.getByRole("searchbox")).toHaveCount(1);
  await expect(
    page.getByRole("search", { name: "Search products" }).getByRole("searchbox"),
  ).toHaveValue("qa-no-match");
});

test("Cosmetics can start an order from a product without adding it to the bag", async ({
  page,
}) => {
  await page.goto("/cosmetics/products");
  const product = page.locator(".entry-cosmetics").first();
  if (!(await product.count())) test.skip();
  await product.click();
  await expect(page.locator(".item-page h1")).toBeVisible({ timeout: 20_000 });
  const option = page.locator(".option-label select");
  if (await option.count()) await option.selectOption({ index: 1 });
  const order = page.getByRole("link", { name: /Order now/i });
  if (!(await order.count())) test.skip();
  await order.click();
  await expect(page.getByRole("heading", { name: "Order this product" })).toBeVisible();
  await expect(page.locator(".cosmetics-bag-item")).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Bag, 0 items" })).toBeVisible();
  await page.getByRole("button", { name: "Increase quantity" }).click();
  await expect(page.locator(".cosmetics-quantity span")).toHaveText("2");
  await expect(page.getByRole("heading", { name: "Delivery details" })).toBeVisible();
});

test("Food Hut basket opens and unsaved requests cannot hand off to WhatsApp", async ({ page }) => {
  await page.goto("/restaurant/menu");
  await page.getByRole("link", { name: /Order basket/ }).click();
  await expect(page).toHaveURL(/\/restaurant\/cart$/);
  await expect(page.getByRole("heading", { name: "Your basket", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Continue in WhatsApp/i })).toHaveCount(0);
  const result = await page.evaluate(async () => {
    const response = await fetch("/api/restaurant/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    return response.status;
  });
  expect(result).toBe(400);
  const alert = await page.evaluate(
    async () => (await fetch("/api/admin/restaurant/orders")).status,
  );
  expect(alert).toBe(403);
});

test("Food Hut confirms an added dish and carries its image into the basket", async ({ page }) => {
  await page.goto("/restaurant/menu", { waitUntil: "networkidle" });
  const card = page.locator(".menu-item-card:has(button.order-add-button)").first();
  if (!(await card.count())) test.skip();
  const hasImage = (await card.locator("img").count()) > 0;
  await card.getByRole("button", { name: "Add to basket" }).click();
  const toast = page.getByRole("status").filter({ hasText: "Added to your order" });
  await expect(toast).toBeVisible();
  await toast.getByRole("link", { name: "View basket" }).click();
  await page.waitForURL("**/restaurant/cart");
  await expect(page.locator(".order-cart-line")).toHaveCount(1);
  await expect(page.locator(".order-line-image")).toBeVisible();
  if (hasImage) await expect(page.locator(".order-line-image img")).toBeVisible();
});
