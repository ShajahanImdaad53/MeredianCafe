import { expect, test } from "@playwright/test";
test("take a QR table order from the menu to a paid customer receipt", async ({
  browser,
  page,
}) => {
  test.skip(
    !process.env.MEREDIAN_TEST_PASSWORD,
    "Run npm run test:e2e to provision the isolated database.",
  );
  test.setTimeout(60000);
  const staff = await browser.newPage();
  await staff.goto("http://localhost:15173/staff/login");
  await staff.getByLabel("Username").fill("browser-test");
  await staff.getByLabel("Password").fill(process.env.MEREDIAN_TEST_PASSWORD!);
  await staff.getByRole("button", { name: "Sign in", exact: true }).click();
  await staff.getByRole("link", { name: "Waiter", exact: true }).click();
  const number = test.info().project.name === "mobile" ? "02" : "01";
  const table = staff.locator(".table-card").filter({
    has: staff.getByRole("heading", { name: "Table " + number, exact: true }),
  });
  await table.getByRole("button", { name: "Open session" }).click();
  const code = table.locator(".join-code");
  await expect(code).toHaveText(/^\d{6}$/);
  const diningCode = (await code.textContent())!;
  await staff
    .getByRole("link", { name: "Administration", exact: true })
    .click();
  if (test.info().project.name === "mobile") {
    await staff.getByLabel("Administration section").selectOption("qr-codes");
  } else {
    await staff.getByRole("link", { name: "QR codes", exact: true }).click();
  }
  await staff
    .getByRole("button", { name: "Table " + number, exact: true })
    .click();
  await expect(
    staff.getByRole("img", { name: "Scan to order at table " + number }),
  ).toBeVisible();
  const png = staff.waitForEvent("download");
  await staff.getByRole("link", { name: "Download PNG" }).click();
  const sign = await png;
  expect(sign.suggestedFilename()).toBe("meredian-table-" + number + ".png");
  await sign.saveAs(test.info().outputPath("table-" + number + ".png"));
  const pdf = staff.waitForEvent("download");
  await staff.getByRole("button", { name: "Download PDF" }).click();
  expect((await pdf).suggestedFilename()).toBe(
    "meredian-table-" + number + ".pdf",
  );
  const tables = await (
    await staff.request.get("http://localhost:15173/api/admin/tables")
  ).json();
  const entry = tables.find((row: { number: string }) => row.number === number);
  await page.goto("/menu?table=" + entry.qr);
  await page.getByLabel("Code from your waiter").fill(diningCode);
  await page.getByRole("button", { name: "Join table", exact: true }).click();
  await expect(
    page.getByText("Dining at table " + number, { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Call waiter" }).click();
  await expect(page.getByText("A waiter has been notified.")).toBeVisible();
  await page
    .getByRole("link", { name: /Crispy Chicken Burger/ })
    .first()
    .click();
  await page.getByRole("button", { name: /Add to cart/ }).click();
  await page.getByRole("link", { name: "Go to checkout" }).click();
  await page.getByRole("button", { name: "Review order" }).click();
  await page.getByRole("button", { name: "Confirm order" }).click();
  const tracking = page.getByRole("heading", { name: /^Order MC-/ });
  await expect(tracking).toBeVisible();
  const order = (await tracking.textContent())!.replace("Order ", "");
  await staff.getByRole("link", { name: "Kitchen", exact: true }).click();
  const ticket = staff.locator(".ticket").filter({ hasText: order });
  await ticket.getByRole("button", { name: "Accept order" }).click();
  await ticket.getByRole("button", { name: "Start preparing" }).click();
  await ticket.getByRole("button", { name: "Mark ready" }).click();
  await staff.getByRole("link", { name: "Waiter", exact: true }).click();
  await staff.getByRole("button", { name: "Resolve request" }).first().click();
  await ticket.getByRole("button", { name: "Mark served" }).click();
  await staff.getByRole("link", { name: "Cashier", exact: true }).click();
  const bill = staff.locator("form").filter({
    has: staff.getByRole("heading", { name: new RegExp(order + " ·") }),
  });
  staff.once("dialog", (dialog) => dialog.accept());
  await bill.getByRole("button", { name: "Save transaction" }).click();
  await ticket.getByRole("button", { name: "Complete order" }).click();
  await expect(page.getByText("Completed", { exact: true })).toHaveAttribute(
    "aria-current",
    "step",
    { timeout: 20000 },
  );
  await expect(page.getByText("Paid", { exact: true })).toBeVisible();
  await staff.close();
});
