export const statuses = [
  "received",
  "confirmed",
  "preparing",
  "ready",
  "served",
  "completed",
  "cancelled",
] as const;
export type Status = (typeof statuses)[number];

const transitions: Partial<Record<Status, Partial<Record<Status, string[]>>>> =
  {
    received: { confirmed: ["kitchen"], cancelled: ["cashier"] },
    confirmed: { preparing: ["kitchen"], cancelled: ["cashier"] },
    preparing: { ready: ["kitchen"] },
    ready: { served: ["waiter"] },
    served: { completed: ["cashier"] },
  };

export function canTransition(from: Status, to: Status, role: string) {
  const allowed = transitions[from]?.[to];
  return (
    !!allowed &&
    (allowed.includes(role) || ["owner", "admin", "manager"].includes(role))
  );
}

export function totals(
  subtotal: number,
  discountBps: number,
  taxBps: number,
  serviceBps: number,
) {
  const discount = Math.round((subtotal * discountBps) / 10000);
  const taxable = subtotal - discount;
  const tax = Math.round((taxable * taxBps) / 10000);
  const service = Math.round((taxable * serviceBps) / 10000);
  return { subtotal, discount, tax, service, total: taxable + tax + service };
}

export function csvCell(value: unknown) {
  const raw = String(value ?? "");
  const safe = /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(raw) ? "'" + raw : raw;
  return '"' + safe.replaceAll('"', '""') + '"';
}
