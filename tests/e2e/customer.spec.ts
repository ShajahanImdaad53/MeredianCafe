import { expect, test } from "@playwright/test";
test("browse, filter, customize, and edit a cart", async ({ page }) => {
  await page.goto("/menu");
  await page.getByRole("link", { name: "Burgers", exact: true }).click();
  await page.getByRole("textbox", { name: "Search the menu" }).fill("crispy");
  await page.getByRole("link", { name: /Crispy Chicken Burger/ }).click();
  await page.getByLabel(/Extra cheese/).check();
  await page.getByRole("button", { name: /Add to cart/ }).click();
  await expect(page.getByText("Extra cheese", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Edit customization" }).click();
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
