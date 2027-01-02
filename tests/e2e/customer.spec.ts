import { expect, test } from "@playwright/test";
test("browse, filter, customize, and edit a cart", async ({ page }) => {
  await page.goto("/menu");
  await page.getByRole("link", { name: "Burgers", exact: true }).click();
  await page.getByRole("textbox", { name: "Search the menu" }).fill("crispy");
  await page.getByRole("link", { name: /Crispy Chicken Burger/ }).click();
  await expect(page.getByRole("button", { name: /^Normal ·/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /^Full ·/ }).click();
  await page.getByLabel(/Extra cheese/).check();
  await page.getByRole("button", { name: /Add to cart/ }).click();
  await expect(page.getByText("Extra cheese", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Crispy Chicken Burger (Full)" })).toBeVisible();
  await page.getByRole("link", { name: "Edit customization" }).click();
  await expect(page.getByRole("button", { name: /^Full ·/ })).toHaveAttribute("aria-pressed", "true");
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

test("shows the updated catalog and lets customers ask about unpriced dishes", async ({ page }) => {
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
  await expect(page.getByRole("button", { name: "Normal", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Full", exact: true }).click();
  await expect(page.getByRole("link", { name: "Buy now" })).toHaveAttribute(
    "href",
    /Chicken%20Noodles%20\(Full\)/,
  );
  await page.getByRole("button", { name: "Add to cart", exact: true }).click();
  await expect(page.getByRole("heading", { name: "WhatsApp order request" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Send request on WhatsApp" })).toHaveAttribute(
    "href",
    /Chicken%20Noodles%20\(Full\)/,
  );
  await page.reload();
  await expect(page.getByRole("link", { name: "Chicken Noodles" })).toBeVisible();
});

test("shows preview categories when the Worker only has sandwiches", async ({ page }) => {
  await page.route("**/api/menu", async (route) => {
    const response = await route.fetch();
    const menu = await response.json();
    menu.categories = menu.categories.filter(({ id }: { id: string }) => id === "sandwiches");
    menu.products = menu.products.filter(({ category_id }: { category_id: string }) => category_id === "sandwiches");
    await route.fulfill({ response, json: menu });
  });
  await page.goto("/");
  const popular = page.getByRole("region", { name: "Popular picks" });
  const kottu = popular.getByRole("article").filter({ hasText: "Chicken Kottu" });
  await expect(kottu.locator("img")).toHaveJSProperty("complete", true);
  await expect(kottu.locator("img")).not.toHaveJSProperty("naturalWidth", 0);
  await expect(kottu.getByRole("link", { name: "Add to cart" })).toBeVisible();
  await expect(kottu.getByRole("link", { name: "Buy now" })).toBeVisible();
  await expect(page.getByRole("link", { name: "077 911 9797" }).first()).toHaveAttribute("href", "tel:+94779119797");
  await page.goto("/menu");
  const categories = page.getByRole("navigation", { name: "Menu categories" });
  await categories.getByRole("link", { name: "Kottu" }).click();
  await page.getByRole("link", { name: /Chicken Kottu/ }).click();
  await expect(page.getByRole("button", { name: "Normal", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Full", exact: true })).toBeVisible();
});

test("quotes a takeaway dish before opening WhatsApp with customer details", async ({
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
  await page.getByRole("button", { name: /^Full ·/ }).click();
  await page.getByLabel(/Extra cheese/).check();
  await page.getByRole("button", { name: "Buy now" }).click();
  await page.getByLabel("Your name").fill("Test Customer");
  await page.getByLabel("Contact number").fill("0771234567");
  await page.getByLabel("Preferred pickup time (optional)").fill("6 pm");
  const quote = page.waitForResponse("**/api/checkout/quote");
  await page.getByRole("button", { name: "Continue to WhatsApp" }).click();
  expect((await quote).ok()).toBeTruthy();
  await page.waitForURL("https://wa.me/94779119797?text=*");
  const message = new URL(page.url()).searchParams.get("text");
  expect(message).toContain("Crispy Chicken Burger (Full)");
  expect(message).toContain("Extra cheese");
  expect(message).toContain("Test Customer");
  expect(message).toContain("0771234567");
  expect(message).toContain("6 pm");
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
