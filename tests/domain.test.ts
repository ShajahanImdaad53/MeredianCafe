import { describe, expect, it } from "vitest";
import { canTransition, csvCell, totals } from "../apps/api/src/domain";
import { equal, passwordHash } from "../apps/api/src/security";

describe("server calculations and policy", () => {
  it("computes discounts, tax and service in minor units", () => {
    expect(totals(134000, 1000, 500, 250)).toEqual({
      subtotal: 134000,
      discount: 13400,
      tax: 6030,
      service: 3015,
      total: 129645,
    });
  });
  it("uses only the designated role for a transition", () => {
    expect(canTransition("received", "confirmed", "kitchen")).toBe(true);
    expect(canTransition("preparing", "ready", "waiter")).toBe(false);
    expect(canTransition("ready", "served", "waiter")).toBe(true);
    expect(canTransition("received", "completed", "owner")).toBe(false);
    expect(canTransition("served", "completed", "cashier")).toBe(true);
  });
  it("escapes CSV cells and protects against formulas", () => {
    expect(csvCell("  =SUM(1,2)")).toBe('"\'  =SUM(1,2)"');
    expect(csvCell('A"B')).toBe('"A""B"');
  });
  it("verifies matching password hashes and rejects mismatches", async () => {
    const hash = await passwordHash(
      "an example passphrase",
      "0123456789abcdef",
    );
    expect(
      equal(
        hash,
        await passwordHash("an example passphrase", "0123456789abcdef"),
      ),
    ).toBe(true);
    expect(
      equal(
        hash,
        await passwordHash("a different passphrase", "0123456789abcdef"),
      ),
    ).toBe(false);
  });
});
