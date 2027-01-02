import { useEffect, useState } from "react";
export const currency = (n: number) =>
  new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    maximumFractionDigits: 2,
  }).format(n / 100);
export const date = (n: number) =>
  new Intl.DateTimeFormat("en-LK", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Colombo",
  }).format(n * 1000);
export const title = (value: string) =>
  value.replaceAll("-", " ").replace(/\b\w/g, (x) => x.toUpperCase());
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await fetch("/api" + path, {
    method,
    headers:
      body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const contentType = response.headers.get("Content-Type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    throw new Error("The restaurant service is unavailable. Please try again later.");
  }
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(data?.error || "Request failed.");
  return data;
}
export function useData<T>(path: string, interval = 0) {
  const [value, setValue] = useState<{
    path: string;
    data: T | null;
    error: string;
  }>({ path, data: null, error: "" });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    let busy = false;
    let finished = false;
    async function load() {
      if (!active || !path || busy) return;
      busy = true;
      try {
        const data = await api<T>(path);
        if (active) setValue({ path, data, error: "" });
        finished =
          path.startsWith("/orders/") &&
          ["completed", "cancelled"].includes(
            (data as { status?: string })?.status || "",
          );
      } catch (error) {
        if (active)
          setValue((old) => ({
            path,
            data: old.path === path ? old.data : null,
            error: String((error as Error).message || error),
          }));
      } finally {
        busy = false;
      }
    }
    void load();
    const timer = interval
      ? window.setInterval(() => {
          if (!document.hidden && !finished) void load();
        }, interval)
      : undefined;
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [path, interval, revision]);
  return {
    data: value.path === path ? value.data : null,
    error: value.path === path ? value.error : "",
    reload: () => setRevision((x) => x + 1),
  };
}
export function saved<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
}
export type Product = {
  id: string;
  category_id: string;
  name: string;
  price: number;
  sale_price: number | null;
  full_price: number | null;
  description: string;
  image: string;
  minutes: number;
  in_stock: number;
  bestseller: number;
  allergens: string;
  ingredients: string;
  vegetarian: number;
  portion: string;
  spice: string;
  translations: string;
};
export type Option = {
  id: string;
  product_id: string;
  name: string;
  price: number;
  option_group: string;
};
export type Menu = {
  categories: { id: string; name: string }[];
  products: Product[];
  options: Option[];
  settings: { details: string; tax_bps: number; service_bps: number };
  reviews: { stars: number; comment: string; sample: number }[];
};
export const portionNames = { normal: "Medium", full: "Large" } as const;
export type PortionSize = keyof typeof portionNames;
export type InquiryLine = {
  productId: string;
  size: PortionSize;
  quantity: number;
};
export type CartLine = {
  productId: string;
  size?: PortionSize;
  quantity: number;
  options: string[];
  notes: string;
};
export type Guest = { number: string | null; active: number };
export type Order = {
  id: string;
  next_statuses?: string[];
  number: string;
  status: string;
  total: number;
  paid: number;
  created_at: number;
  updated_at: number;
  estimate: number;
  table_number: string | null;
  notes: string;
  payment_method: string;
  items: {
    id: string;
    name: string;
    quantity: number;
    price: number;
    allergens: string;
    notes: string;
  }[];
  options: { item_id: string; name: string; price: number }[];
  history: { status: string; created_at: number }[];
};
export type User = { id: string; username: string; role: string };
export const managers = ["owner", "admin", "manager"];
export const stages = [
  "received",
  "confirmed",
  "preparing",
  "ready",
  "served",
  "completed",
];
export function translated(p: Product, lang: string) {
  try {
    const translation = JSON.parse(p.translations)[lang];
    return { ...p, ...translation };
  } catch {
    return p;
  }
}
