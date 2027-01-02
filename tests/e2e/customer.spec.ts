import { expect, test } from "@playwright/test";
test("shows an icon-only WhatsApp shortcut above the mobile navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("https://wa.me/**", (route) => route.fulfill({ body: "WhatsApp" }));
  await page.addInitScript(() => {
    localStorage.setItem("mc-inquiries", JSON.stringify([
      { productId: "chicken-kottu", size: "normal", quantity: 2 },
    ]));
  });
  await page.goto("/");
  const shortcut = page.getByRole("link", { name: "Chat on WhatsApp" });
  const navigation = page.getByRole("navigation", { name: "Mobile navigation" });
  const footer = page.getByRole("contentinfo");
  const footerLinks = footer.getByRole("navigation", { name: "Footer" });
  for (const label of ["About", "Contact", "Privacy", "Terms", "Staff"]) {
    await expect(footerLinks.getByRole("link", { name: label, exact: true })).toBeVisible();
  }
  await expect(footer.getByRole("link", { name: "077 911 9797" })).toHaveAttribute("href", "tel:+94779119797");
  await expect(shortcut).toBeVisible();
  await expect(shortcut).toHaveText("");
  await expect(shortcut.locator("img")).not.toHaveJSProperty("naturalWidth", 0);
  await expect(navigation.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
  await expect(navigation.getByRole("link", { name: "Cart (2)", exact: true }))
    .toContainText("2");
  await expect(page.getByRole("link", { name: "WhatsApp", exact: true })).toHaveCount(0);
  const buttonBounds = await shortcut.boundingBox();
  const navBounds = await navigation.boundingBox();
  expect(buttonBounds).not.toBeNull();
  expect(navBounds).not.toBeNull();
  expect(buttonBounds!.y + buttonBounds!.height).toBeLessThan(navBounds!.y);
  expect(buttonBounds!.x + buttonBounds!.width).toBeCloseTo(navBounds!.x + navBounds!.width);
  await navigation.getByRole("link", { name: "Menu", exact: true }).click();
  await expect(navigation.getByRole("link", { name: "Menu", exact: true })).toHaveAttribute("aria-current", "page");
  await shortcut.click();
  await page.waitForURL("https://wa.me/94779119797");
});

test("automatically rotates the featured dishes without slideshow controls", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install();
  await page.goto("/");
  const featured = page.getByRole("group", { name: "Featured dishes" });
  const image = featured.getByRole("img");
  await expect(image).toHaveAttribute("alt", "Special Nasi Goreng");
  await expect(featured.getByRole("button")).toHaveCount(0);
  await page.clock.fastForward(10_000);
  await expect(image).not.toHaveAttribute("alt", "Special Nasi Goreng");
});

test("browse, filter, customize, and edit a cart", async ({ page }) => {
  await page.goto("/menu");
  await page.getByRole("link", { name: "Burgers", exact: true }).click();
  await page.getByRole("textbox", { name: "Search the menu" }).fill("crispy");
  await page.getByRole("link", { name: /Crispy Chicken Burger/ }).click();
  await expect(page.getByRole("button", { name: /^Medium ·/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /^Large ·/ }).click();
  await page.getByLabel(/Extra cheese/).check();
  await page.getByRole("button", { name: /Add to cart/ }).click();
  await expect(page.getByText("Extra cheese", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Crispy Chicken Burger (Large)" })).toBeVisible();
  await page.getByRole("link", { name: "Edit customization" }).click();
  await expect(page.getByRole("button", { name: /^Large ·/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel(/Extra cheese/).uncheck();
  await page.getByRole("button", { name: /Save changes/ }).click();
  await expect(page.getByText("Extra cheese", { exact: true })).toHaveCount(0);
});
test("staff route requires login", async ({ page }) => {
  await page.goto("/kitchen");
  await expect(
    page.getByRole("heading", { name: "Staff sign-in" }),
  ).toBeVisible();
});

test("staff can change only the Medium and Large prices from the products list", async ({ page }) => {
  const password = process.env.MEREDIAN_TEST_PASSWORD;
  test.skip(!password, "Run npm run test:e2e to provision the isolated database.");
  await page.goto("/staff/login");
  await page.getByLabel("Username").fill("browser-test");
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("link", { name: "Administration", exact: true }).waitFor();
  await page.goto("/admin/products");
  const path = "/api/admin/products/chicken-noodles/prices";
  const menu = await (await page.request.get("/api/menu")).json();
  const old = menu.products.find(({ id }: { id: string }) => id === "chicken-noodles");
  try {
    await page.getByRole("searchbox", { name: "Search products" }).fill("Chicken Noodles");
    await page.getByRole("row", { name: /Chicken Noodles/ }).getByRole("button", { name: "Edit prices" }).click();
    await expect(page.getByRole("heading", { name: "Edit prices for Chicken Noodles" })).toBeVisible();
    await page.getByLabel("Medium price (LKR)", { exact: true }).fill("1220.50");
    await page.getByLabel("Large price (LKR)", { exact: true }).fill("1770");
    const saved = page.waitForResponse(`**${path}`);
    await page.getByRole("button", { name: "Save prices" }).click();
    expect((await saved).ok()).toBeTruthy();
    await expect(page.getByRole("status")).toHaveText("Prices saved.");
    const updated = await (await page.request.get("/api/menu")).json();
    expect(updated.products.find(({ id }: { id: string }) => id === "chicken-noodles"))
      .toMatchObject({ price: 122050, full_price: 177000, name: "Chicken Noodles" });
  } finally {
    await page.request.patch(path, {
      headers: { Origin: new URL(page.url()).origin },
      data: { price: old.price, sale_price: old.sale_price, full_price: old.full_price },
      timeout: 5000,
    });
  }
});

test("shows the updated catalog and lets customers ask about unpriced dishes", async ({ page }) => {
  const menu = await (await page.request.get("/api/menu")).json();
  menu.products = menu.products.filter(({ id }: { id: string }) => id !== "chicken-noodles");
  await page.route("**/api/menu", (route) => route.fulfill({ json: menu }));
  await page.goto("/menu?view=all");
  for (const name of [
    "Chicken Pasta", "Chicken Noodles", "Brownie", "Dream Cake",
    "Brownie Bites", "Red Velvet Cake", "Wattilappam", "BBQ Quarter",
  ]) {
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  }
  for (const name of ["Double Cheese Burger", "Garlic Bread", "Chicken Pizza", "Weekend Pizza Deal"]) {
    await expect(page.getByRole("heading", { name, exact: true })).toHaveCount(0);
  }
  await page.getByRole("link", { name: "Chicken Noodles", exact: true }).click();
  await expect(page.getByRole("button", { name: "Medium", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Large", exact: true }).click();
  await page.getByRole("button", { name: "Buy now", exact: true }).click();
  const order = page.getByRole("dialog", { name: "How would you like to order?" });
  await expect(order.getByText("1 × Chicken Noodles (Large)")).toBeVisible();
  await order.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Add to cart", exact: true }).click();
  await expect(page.getByRole("heading", { name: "WhatsApp order request" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Send request on WhatsApp" })).toHaveAttribute(
    "href",
    /Chicken%20Noodles%20\(Large\)/,
  );
  await page.reload();
  await expect(page.getByRole("link", { name: "Chicken Noodles" })).toBeVisible();
});

test("shows preview categories when the Worker only has sandwiches", async ({ page }) => {
  const menu = await (await page.request.get("/api/menu")).json();
  menu.categories = menu.categories.filter(({ id }: { id: string }) => id === "sandwiches");
  menu.products = menu.products.filter(({ category_id }: { category_id: string }) => category_id === "sandwiches");
  await page.route("**/api/menu", (route) => route.fulfill({ json: menu }));
  await page.goto("/");
  const popular = page.getByRole("region", { name: "Popular picks" });
  const kottu = popular.getByRole("article").filter({ hasText: "Chicken Kottu" });
  await expect(kottu.locator("img")).toHaveJSProperty("complete", true);
  await expect(kottu.locator("img")).not.toHaveJSProperty("naturalWidth", 0);
  await expect(kottu.getByRole("link", { name: "Add to cart" })).toBeVisible();
  await expect(kottu.getByRole("button", { name: "Buy now" })).toBeVisible();
  await expect(page.getByRole("link", { name: "077 911 9797" }).first()).toHaveAttribute("href", "tel:+94779119797");
  await page.goto("/menu");
  const categories = page.getByRole("navigation", { name: "Menu categories" });
  await categories.getByRole("link", { name: "Kottu" }).click();
  await page.getByRole("link", { name: /Chicken Kottu/ }).click();
  await expect(page.getByRole("button", { name: "Medium", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Large", exact: true })).toBeVisible();
});

test("opens a Take Away WhatsApp order with the quoted size and customizations", async ({
  page,
}) => {
  await page.route("https://wa.me/**", (route) =>
    route.fulfill({ body: "WhatsApp", contentType: "text/plain" }),
  );
  await page.goto("/product/crispy-chicken-burger");
  await page.getByRole("button", { name: "Available", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Available to order" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back to dish" }).click();
  await page.getByRole("button", { name: /^Large ·/ }).click();
  await page.getByLabel(/Extra cheese/).check();
  await page.getByRole("form", { name: "Order Crispy Chicken Burger" })
    .getByRole("button", { name: "Buy now" }).click();
  const order = page.getByRole("dialog", { name: "How would you like to order?" });
  await order.getByRole("radio", { name: "Take Away" }).check();
  await order.getByLabel("Name", { exact: true }).fill("Test Customer");
  await order.getByLabel("Mobile number").fill("0771234567");
  await order.getByLabel("Preferred pickup time (optional)").fill("18:30");
  const quote = page.waitForResponse("**/api/checkout/whatsapp");
  await order.getByRole("button", { name: "Continue to WhatsApp" }).click();
  expect((await quote).ok()).toBeTruthy();
  await page.waitForURL("https://wa.me/94779119797?text=*");
  const message = new URL(page.url()).searchParams.get("text");
  expect(message).toContain("Crispy Chicken Burger (Large)");
  expect(message).toContain("Extra cheese");
  expect(message).toContain("Quoted total:");
  expect(message).toContain("Order type: Take Away");
  expect(message).toContain("Name: Test Customer");
  expect(message).toContain("Mobile number: 0771234567");
  expect(message).toContain("Preferred pickup time: 18:30");
  expect(message).not.toContain("Delivery charge:");
});

test("Buy now on a dish card supports Dine In with a Medium portion", async ({ page }) => {
  await page.route("https://wa.me/**", (route) => route.fulfill({ body: "WhatsApp" }));
  await page.goto("/");
  const dish = page.getByRole("region", { name: "Popular picks" })
    .getByRole("article").filter({ hasText: "Chicken Kottu" });
  await dish.getByRole("button", { name: "Buy now" }).click();
  const order = page.getByRole("dialog", { name: "How would you like to order?" });
  await order.getByRole("radio", { name: "Dine In" }).check();
  await order.getByLabel("Name", { exact: true }).fill("Test Customer");
  await order.getByLabel("Mobile number").fill("0771234567");
  await order.getByLabel("Table number (optional)").fill("04");
  await order.getByRole("button", { name: "Continue to WhatsApp" }).click();
  await page.waitForURL("https://wa.me/94779119797?text=*");
  const message = new URL(page.url()).searchParams.get("text");
  expect(message).toContain("Chicken Kottu (Medium)");
  expect(message).toContain("Order type: Dine In");
  expect(message).toContain("Table number: 04");
});

test("Home Delivery includes the address, optional directions, and cash fee", async ({ page }) => {
  await page.route("https://wa.me/**", (route) => route.fulfill({ body: "WhatsApp" }));
  await page.goto("/product/chicken-kottu");
  await page.getByRole("form", { name: "Order Chicken Kottu" })
    .getByRole("button", { name: "Buy now" }).click();
  const order = page.getByRole("dialog", { name: "How would you like to order?" });
  await order.getByRole("radio", { name: "Home Delivery" }).check();
  await expect(order.getByText(/Delivery charge.*150\.00/)).toBeVisible();
  await order.getByLabel("Name", { exact: true }).fill("Test Customer");
  await order.getByLabel("Mobile number").fill("0771234567");
  const address = order.getByLabel("Home address");
  await expect(address).toHaveJSProperty("required", true);
  await address.fill("10 Test Road");
  const location = order.getByLabel("Delivery location link (optional)");
  const landmark = order.getByLabel("Landmark (optional)");
  await expect(location).toHaveJSProperty("required", false);
  await expect(landmark).toHaveJSProperty("required", false);
  await location.fill("https://maps.example.com/test-location");
  await landmark.fill("Near the clock tower");
  await order.getByRole("button", { name: "Continue to WhatsApp" }).click();
  await page.waitForURL("https://wa.me/94779119797?text=*");
  const message = new URL(page.url()).searchParams.get("text");
  expect(message).toContain("Order type: Home Delivery");
  expect(message).toContain("Home address: 10 Test Road");
  expect(message).toContain("Delivery location: https://maps.example.com/test-location");
  expect(message).toContain("Landmark: Near the clock tower");
  expect(message).toMatch(/Delivery charge: LKR\s+150\.00/);
  expect(message).toContain("Payment: Cash on delivery");
});

test("shows a browse-only catalog when the menu API returns HTML", async ({
  page,
}) => {
  await page.route("**/api/menu", (route) =>
    route.fulfill({
      status: 404,
      contentType: "text/html",
      body: "<h1>Not found</h1>",
    }),
  );
  await page.goto("/menu");
  await expect(page.getByText("Sample menu.", { exact: false })).toBeVisible();
  await page.getByRole("link", { name: "Burgers", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Crispy Chicken Burger" }),
  ).toBeVisible();
  await page.goto("/offers");
  await expect(
    page.getByRole("heading", { name: "Chicken Burger Combo" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /add to cart/i })).toHaveCount(
    0,
  );
});

test("shows loading while a slow menu request completes", async ({ page }) => {
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/menu", async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto("/menu");
  try {
    await expect(page.getByRole("status", { name: "Loading" })).toBeVisible();
  } finally {
    release();
  }
  await expect(
    page.getByRole("link", { name: "Burgers", exact: true }),
  ).toBeVisible();
});
