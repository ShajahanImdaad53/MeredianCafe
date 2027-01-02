import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, currency, title, useData, type Order } from "./data";
import { ErrorText, Loading, OrderItems } from "./shop";
import { DishPhoto } from "./catalog-photos";

type RecordData = Record<string, string | number | null>;
type Field = [
  key: string,
  kind: "text" | "number" | "boolean" | "nullable" | "textarea" | "password",
  fallback: string | number | null,
];
const sections = [
  "dashboard",
  "products",
  "categories",
  "modifiers",
  "orders",
  "kitchen-support",
  "tables",
  "qr-codes",
  "inventory",
  "ingredients",
  "recipes",
  "suppliers",
  "employees",
  "roles",
  "customers",
  "promotions",
  "reviews",
  "payments",
  "reports",
  "settings",
  "audit-logs",
];
const productPrices = ["price", "sale_price", "full_price"];
const priceLabels: Record<string, string> = {
  price: "Medium price",
  sale_price: "Medium sale price",
  full_price: "Large price",
};
function priceInMinorUnits(value: FormDataEntryValue | null) {
  return value == null || value === "" ? null : Math.round(Number(value) * 100);
}
const forms: Record<string, Field[]> = {
  categories: [
    ["name", "text", ""],
    ["active", "boolean", 1],
  ],
  products: [
    ["category_id", "text", ""],
    ["sku", "text", ""],
    ["name", "text", ""],
    ["description", "textarea", ""],
    ["image", "text", ""],
    ["price", "number", 0],
    ["sale_price", "nullable", null],
    ["full_price", "nullable", null],
    ["minutes", "number", 10],
    ["available", "boolean", 1],
    ["bestseller", "boolean", 0],
    ["ingredients", "textarea", ""],
    ["allergens", "textarea", ""],
    ["vegetarian", "boolean", 0],
    ["spice", "text", ""],
    ["portion", "text", ""],
    ["translations", "textarea", "{}"],
  ],
  modifiers: [
    ["product_id", "text", ""],
    ["name", "text", ""],
    ["price", "number", 0],
    ["option_group", "text", ""],
    ["active", "boolean", 1],
  ],
  tables: [
    ["number", "text", ""],
    ["capacity", "number", 4],
    ["active", "boolean", 1],
    ["cleaning", "boolean", 0],
    ["waiter_id", "nullable", null],
  ],
  suppliers: [
    ["name", "text", ""],
    ["contact", "text", ""],
    ["active", "boolean", 1],
  ],
  ingredients: [
    ["name", "text", ""],
    ["unit", "text", ""],
    ["cost", "number", 0],
    ["supplier_id", "nullable", null],
  ],
  recipes: [
    ["product_id", "text", ""],
    ["ingredient_id", "text", ""],
    ["quantity", "number", 1],
  ],
  employees: [
    ["username", "text", ""],
    ["role", "text", "kitchen"],
    ["active", "boolean", 1],
    ["password", "password", ""],
  ],
  promotions: [
    ["label", "text", ""],
    ["discount_bps", "number", 1000],
    ["active", "boolean", 1],
  ],
  reviews: [["approved", "boolean", 0]],
  settings: [
    ["tax_bps", "number", 0],
    ["service_bps", "number", 0],
    ...["hours", "address", "phone", "about", "social", "privacy", "terms"].map(
      (k) => [k, "textarea", ""] as Field,
    ),
  ],
};
function FieldInput({
  field,
  row,
  rupees,
}: {
  field: Field;
  row: RecordData;
  rupees: boolean;
}) {
  const [name, kind, fallback] = field;
  const value = row[name] ?? fallback ?? "";
  const label =
    ((rupees && priceLabels[name]) || title(name.replaceAll("_", " "))) +
    (rupees
      ? " (LKR)"
      : ["price", "sale_price", "cost"].includes(name)
        ? " (minor units)"
        : "");
  if (kind === "boolean")
    return (
      <label className="check">
        <input
          name={name}
          type="checkbox"
          defaultChecked={Number(value) === 1}
        />
        {label}
      </label>
    );
  if (kind === "textarea")
    return (
      <label>
        {label}
        <textarea name={name} defaultValue={value} />
      </label>
    );
  if (name === "role")
    return (
      <label>
        Role
        <select name={name} defaultValue={value}>
          {["admin", "manager", "kitchen", "waiter", "cashier"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
    );
  return (
    <label>
      {label}
      <input
        name={name}
        type={
          rupees || kind === "number"
            ? "number"
            : kind === "password"
              ? "password"
              : "text"
        }
        defaultValue={rupees && value !== "" ? Number(value) / 100 : value}
        step={rupees ? "0.01" : undefined}
        min={rupees ? 0 : undefined}
        max={rupees ? 1000000 : undefined}
        required={rupees && name === "price"}
        autoComplete={kind === "password" ? "new-password" : undefined}
      />
    </label>
  );
}
function Management({ section }: { section: string }) {
  const settings = section === "settings";
  const { data, error, reload } = useData<RecordData[] | RecordData>(
    "/admin/" + section,
  );
  const [selected, select] = useState<RecordData | null>(null);
  const [pricing, setPricing] = useState<RecordData | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");
  const [query, setQuery] = useState("");
  const editor = useRef<HTMLFormElement>(null);
  const products = section === "products";
  const search = query.trim().toLowerCase();
  const list = (Array.isArray(data) ? data : []).filter(
    (item) =>
      !products ||
      [item.name, item.sku, item.id, item.category_id].some((value) =>
        String(value ?? "").toLowerCase().includes(search),
      ),
  );
  useEffect(() => {
    if (!imageFile) return;
    const preview = URL.createObjectURL(imageFile);
    setImagePreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [imageFile]);
  useEffect(() => {
    if (products && (selected || pricing)) editor.current?.scrollIntoView({ block: "start" });
  }, [products, selected, pricing]);
  const details =
    settings && data && !Array.isArray(data)
      ? { ...data, ...JSON.parse(String(data.details || "{}")) }
      : null;
  const row = details || selected;
  const fields = forms[section];
  async function savePrices(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pricing) return;
    const form = new FormData(event.currentTarget);
    setMessage("");
    setBusy(true);
    try {
      await api("/admin/products/" + encodeURIComponent(String(pricing.id)) + "/prices", "PATCH",
        Object.fromEntries(productPrices.map((name) => [name, priceInMinorUnits(form.get(name))])),
      );
      reload();
      setPricing(null);
      setMessage("Prices saved.");
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setMessage("");
    setBusy(true);
    const payload: Record<string, unknown> = {};
    for (const [key, type] of fields) {
      const value = form.get(key);
      if (type === "password" && !value) continue;
      if (products && productPrices.includes(key)) {
        payload[key] = priceInMinorUnits(value);
        continue;
      }
      payload[key] =
        type === "boolean"
          ? Number(value !== null)
          : type === "number"
            ? Number(value)
            : type === "nullable"
              ? value || null
              : value;
    }
    if (settings) {
      const { tax_bps, service_bps, ...details } = payload;
      Object.assign(payload, { tax_bps, service_bps, details });
      for (const key of Object.keys(details)) delete payload[key];
    }
    const id = String(
      row?.id || row?.order_id || form.get("id") || crypto.randomUUID(),
    );
    try {
      if (products && imageFile) {
        const response = await fetch("/api/admin/images", {
          method: "POST",
          headers: { "Content-Type": imageFile.type },
          body: imageFile,
        });
        const result = (await response.json()) as { error?: string; path?: string };
        if (!response.ok || !result.path) {
          throw new Error(result.error || "Could not upload the product photo.");
        }
        payload.image = result.path;
      }
      await api(
        "/admin/" + section + "/" + encodeURIComponent(id),
        "PUT",
        payload,
      );
      reload();
      select(null);
      setImageFile(null);
      setImagePreview("");
      setMessage("Saved.");
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <ErrorText message={error} />
      {message && <p role="status">{message}</p>}
      {!settings && section !== "reviews" && (
        <button
          className="button"
          disabled={busy}
          onClick={() => {
            select({});
            setPricing(null);
            setImageFile(null);
            setImagePreview("");
            setMessage("");
          }}
        >
          New {products ? "product" : section === "categories" ? "category" : "record"}
        </button>
      )}
      {products && pricing && (
        <form className="panel form" ref={editor} key={String(pricing.id)} onSubmit={savePrices}>
          <h2>Edit prices for {pricing.name}</h2>
          <div className="inline">
            {fields.filter(([name]) => productPrices.includes(name)).map((field) => (
              <FieldInput key={field[0]} row={pricing} field={field} rupees />
            ))}
          </div>
          <div className="inline">
            <button className="button" disabled={busy}>Save prices</button>
            <button type="button" disabled={busy} onClick={() => setPricing(null)}>Cancel</button>
          </div>
        </form>
      )}
      {row && (
        <form
          className="panel form"
          ref={editor}
          key={String(row.id || row.order_id || row.product_id || "new")}
          onSubmit={save}
        >
          <h2>
            {settings
              ? "Restaurant configuration"
              : Object.keys(row).length
                ? products
                  ? `Edit ${row.name}`
                  : "Edit record"
                : "Create record"}
          </h2>
          {!Object.keys(row).length &&
            ["categories", "products", "promotions"].includes(section) && (
              <label>
                {section === "promotions" ? "Coupon code" : "Record ID"}
                <input name="id" pattern="[A-Za-z0-9_-]+" required />
              </label>
            )}
          {section === "recipes" && (
            <p>Set quantity to zero to remove an ingredient from a recipe.</p>
          )}
          {products && (
            <>
              {imageFile && imagePreview ? (
                <img className="admin-product-photo" src={imagePreview} alt="Selected product photo" width="96" height="72" />
              ) : row.id && (
                <DishPhoto
                  className="admin-product-photo"
                  dish={{ id: String(row.id), category_id: String(row.category_id), image: String(row.image ?? "") }}
                  alt="Current product photo"
                  width="96"
                  height="72"
                />
              )}
              <label>
                Replace product photo (PNG, JPEG or WebP, up to 1.9 MB)
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={busy}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.setCustomValidity(file && file.size > 1900000
                      ? "Choose a photo up to 1.9 MB."
                      : "");
                    setImageFile(file ?? null);
                    setImagePreview("");
                    setMessage("");
                  }}
                />
              </label>
            </>
          )}
          {fields.map((field) => (
            <FieldInput
              key={field[0]}
              field={field}
              row={row}
              rupees={products && productPrices.includes(field[0])}
            />
          ))}
          <div className="inline">
            <button className="button" disabled={busy}>
              Save changes
            </button>
            {!settings && (
              <button type="button" disabled={busy} onClick={() => select(null)}>
                Cancel
              </button>
            )}
          </div>
        </form>
      )}
      {products && (
        <label>
          Search products
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
      )}
      {!settings && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name / ID</th>
                {section === "products" ? (
                  <>
                    <th>Photo</th>
                    <th>Medium price</th>
                    <th>Medium sale price</th>
                    <th>Large price</th>
                    <th>Availability</th>
                  </>
                ) : (
                  <th>Details</th>
                )}
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r, i) => (
                <tr key={String(r.id || r.order_id || i)}>
                  <td>
                    {r.name ||
                      r.number ||
                      r.username ||
                      r.label ||
                      r.product_id ||
                      r.order_id}
                    {products && (
                      <button
                        className="button secondary small admin-edit-prices"
                        disabled={busy}
                        onClick={() => {
                          select(null);
                          setPricing(r);
                          setImageFile(null);
                          setMessage("");
                        }}
                      >
                        Edit prices
                      </button>
                    )}
                  </td>
                  {section === "products" ? (
                    <>
                      <td>
                        <DishPhoto
                          className="admin-product-photo"
                          dish={{ id: String(r.id), category_id: String(r.category_id), image: String(r.image ?? "") }}
                          alt=""
                          width="64"
                          height="48"
                          loading="lazy"
                        />
                      </td>
                      <td>{currency(Number(r.price))}</td>
                      <td>{r.sale_price == null ? "—" : currency(Number(r.sale_price))}</td>
                      <td>{r.full_price == null ? "—" : currency(Number(r.full_price))}</td>
                      <td>
                        {Number(r.available) === 1
                          ? "Available"
                          : "Unavailable"}
                      </td>
                    </>
                  ) : (
                    <td>
                      {r.comment ||
                        r.role ||
                        r.category_id ||
                        r.sku ||
                        r.contact ||
                        r.unit ||
                        r.ingredient_id ||
                        r.id}
                    </td>
                  )}
                  <td>
                    <button
                      disabled={busy}
                      onClick={() => {
                        select(r);
                        setPricing(null);
                        setImageFile(null);
                        setImagePreview("");
                        setMessage("");
                      }}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
type Report = {
  costs: {
    food_cost: number;
    gross_profit: number;
    covered: number;
    lines: number;
  };
  sample: boolean;
  sales: { day: string; revenue: number }[];
  orders: { status: string; count: number; value: number }[];
  popular: { name: string; quantity: number }[];
  occupancy: { tables: number; occupied: number };
  satisfaction: { average: number | null; reviews: number };
  alerts: { name: string; quantity: number; threshold: number; unit: string }[];
  methods: { method: string; revenue: number }[];
  prep: { minutes: number | null };
};
function ReportView() {
  const [days, setDays] = useState("7");
  const { data, error } = useData<Report>("/admin/reports?days=" + days);
  if (!data && error) return <ErrorText message={error} />;
  const count = data?.orders.reduce((sum, x) => sum + x.count, 0) || 0;
  const completed = data?.orders.find((x) => x.status === "completed");
  return (
    <div className="printable">
      <div className="inline no-print">
        <label>
          Reporting period{" "}
          <select value={days} onChange={(e) => setDays(e.target.value)}>
            <option value="1">Today</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
          </select>
        </label>
        <a
          className="button secondary"
          href={"/api/admin/reports?format=csv&days=" + days}
        >
          Download CSV
        </a>
        <button onClick={() => window.print()}>Print report</button>
      </div>
      {data ? (
        <>
          {data.sample && (
            <p>Development data may include sample transactions.</p>
          )}
          <div className="summary-grid">
            {[
              [
                "Net revenue",
                currency(data.sales.reduce((sum, x) => sum + x.revenue, 0)),
              ],
              ["Orders", count],
              ["Completed", completed?.count || 0],
              [
                "Cancelled",
                data.orders.find((x) => x.status === "cancelled")?.count || 0,
              ],
              [
                "Average completed order",
                currency(
                  completed ? Math.round(completed.value / completed.count) : 0,
                ),
              ],
              [
                "Average preparation",
                data.prep.minutes === null
                  ? "No data"
                  : data.prep.minutes + " min",
              ],
              [
                "Occupancy",
                data.occupancy.occupied + " / " + data.occupancy.tables,
              ],
              [
                "Customer rating",
                data.satisfaction.average === null
                  ? "No data"
                  : data.satisfaction.average.toFixed(1) + " / 5",
              ],
            ].map(([label, value]) => (
              <article className="panel" key={label}>
                <p>{label}</p>
                <strong className="metric">{value}</strong>
              </article>
            ))}
          </div>
          <article className="panel">
            <h2>Estimated food costs and gross profit</h2>
            {data.costs.covered ? (
              <>
                <p>
                  {currency(data.costs.food_cost)} food cost ?{" "}
                  {currency(data.costs.gross_profit)} estimated gross profit
                </p>
                <p>
                  Based on current recipe costs and {data.costs.covered} of{" "}
                  {data.costs.lines} completed order lines. Excludes operating
                  costs and modifier ingredient costs.
                </p>
              </>
            ) : (
              <p>
                No completed order lines with configured recipes in this period.
              </p>
            )}
          </article>
          <article className="panel">
            <h2>Daily net sales</h2>
            {data.sales.length ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart
                  data={data.sales.map((x) => ({
                    ...x,
                    revenue: x.revenue / 100,
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="day" />
                  <YAxis />
                  <Tooltip formatter={(x) => currency(Number(x) * 100)} />
                  <Bar dataKey="revenue" fill="#ea580c" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p>No recorded payments in this period.</p>
            )}
          </article>
          <div className="summary-grid">
            <article className="panel">
              <h2>Popular dishes</h2>
              <ul>
                {data.popular.map((x) => (
                  <li key={x.name}>
                    {x.name} · {x.quantity}
                  </li>
                ))}
              </ul>
            </article>
            <article className="panel">
              <h2>Inventory alerts</h2>
              <ul>
                {data.alerts.map((x) => (
                  <li key={x.name}>
                    {x.name} · {x.quantity} {x.unit} remaining
                  </li>
                ))}
              </ul>
            </article>
            <article className="panel">
              <h2>Payment methods</h2>
              <ul>
                {data.methods.map((x) => (
                  <li key={x.method}>
                    {title(x.method)} · {currency(x.revenue)}
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </>
      ) : (
        <Loading />
      )}
    </div>
  );
}
function QrCodes() {
  const tables = useData<RecordData[]>("/admin/tables");
  const config = useData<{ base: string }>("/admin/config");
  const [preview, setPreview] = useState<{
    number: string;
    image: string;
    url: string;
  } | null>(null);
  const [error, setError] = useState("");
  async function generate(table: RecordData) {
    if (!config.data) return;
    try {
      const QR = (await import("qrcode")).default;
      const url = new URL("/menu", config.data.base);
      url.searchParams.set("table", String(table.qr));
      const matrix = await QR.toDataURL(url.href, {
        width: 560,
        margin: 4,
        errorCorrectionLevel: "M",
      });
      const canvas = document.createElement("canvas");
      canvas.width = 680;
      canvas.height = 820;
      const context = canvas.getContext("2d")!;
      const image = new Image();
      image.src = matrix;
      await image.decode();
      context.fillStyle = "#fff8ef";
      context.fillRect(0, 0, 680, 820);
      context.textAlign = "center";
      context.fillStyle = "#121212";
      context.font = "bold 44px sans-serif";
      context.fillText("Meredian Cafe", 340, 72);
      context.font = "bold 36px sans-serif";
      context.fillText("Table " + table.number, 340, 133);
      context.drawImage(image, 60, 150);
      context.font = "bold 35px sans-serif";
      context.fillText("Scan to Order", 340, 768);
      setPreview({
        number: String(table.number),
        image: canvas.toDataURL("image/png"),
        url: url.href,
      });
    } catch (error) {
      setError((error as Error).message);
    }
  }
  async function pdf() {
    if (!preview) return;
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF();
      doc.addImage(preview.image, "PNG", 30, 22, 150, 181);
      doc.save("meredian-table-" + preview.number + ".pdf");
    } catch (error) {
      setError((error as Error).message);
    }
  }
  return (
    <>
      <ErrorText message={error || tables.error || config.error} />
      <p>
        Print the QR sign and ask a waiter to issue a fresh dining code when
        guests arrive.
      </p>
      <div className="chips">
        {tables.data
          ?.filter((t) => t.active)
          .map((t) => (
            <button key={t.id} onClick={() => void generate(t)}>
              Table {t.number}
            </button>
          ))}
      </div>
      {preview && (
        <div className="panel qr printable">
          <img
            src={preview.image}
            alt={"Scan to order at table " + preview.number}
          />
          <div className="inline no-print">
            <a
              className="button"
              href={preview.image}
              download={"meredian-table-" + preview.number + ".png"}
            >
              Download PNG
            </a>
            <button onClick={() => void pdf()}>Download PDF</button>
            <button onClick={() => window.print()}>Print</button>
            <button
              onClick={async () => {
                const table = tables.data?.find(
                  (t) => String(t.number) === preview.number,
                );
                if (
                  !table ||
                  !confirm(
                    "Invalidate the printed QR for table " +
                      preview.number +
                      "?",
                  )
                )
                  return;
                try {
                  await api(
                    "/admin/tables/" + table.id + "/rotate",
                    "POST",
                    {},
                  );
                  setPreview(null);
                  tables.reload();
                } catch (error) {
                  setError((error as Error).message);
                }
              }}
            >
              Regenerate identifier
            </button>
          </div>
        </div>
      )}
    </>
  );
}
function Inventory() {
  const inventory = useData<RecordData[]>("/admin/inventory");
  const movements = useData<RecordData[]>("/admin/inventory/movements");
  const [message, setMessage] = useState("");
  return (
    <>
      <ErrorText message={inventory.error || movements.error} />
      {message && <p role="status">{message}</p>}
      <div className="summary-grid">
        {inventory.data?.map((row) => (
          <form
            className="panel form"
            key={row.id}
            onSubmit={async (e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              try {
                await api("/admin/inventory/" + row.id, "POST", {
                  delta: Number(form.get("delta")),
                  threshold: Number(form.get("threshold")),
                  reason: form.get("reason"),
                });
                setMessage("Stock updated.");
                inventory.reload();
                movements.reload();
              } catch (error) {
                setMessage((error as Error).message);
              }
            }}
          >
            <h3>{row.name}</h3>
            <p>
              {row.quantity} {row.unit} on hand
            </p>
            <label>
              Stock change (negative for waste)
              <input type="number" name="delta" defaultValue="0" required />
            </label>
            <label>
              Low stock threshold
              <input
                type="number"
                name="threshold"
                min="0"
                defaultValue={row.threshold ?? 0}
                required
              />
            </label>
            <label>
              Reason
              <input name="reason" required maxLength={120} />
            </label>
            <button className="button">Save stock movement</button>
          </form>
        ))}
      </div>
      <h2>Movement history</h2>
      <ul>
        {movements.data?.map((x) => (
          <li key={x.id}>
            {x.name} · {x.delta} · {x.reason}
          </li>
        ))}
      </ul>
    </>
  );
}
function ReadOnly({ section }: { section: string }) {
  const data = useData<RecordData[]>(
    section === "payments" ? "/staff/payments" : "/admin/" + section,
  );
  return (
    <>
      <ErrorText message={data.error} />
      <div className="table-wrap">
        <table>
          <tbody>
            {data.data?.map((r, i) => (
              <tr key={i}>
                {Object.values(r).map((x, j) => (
                  <td key={j}>{x}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
function OrderEditor({ order, reload }: { order: Order; reload: () => void }) {
  const [editing, setEditing] = useState(false);
  const [previous, setPrevious] = useState(order.notes);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const editable = ["received", "confirmed", "preparing", "ready"].includes(
    order.status,
  );
  async function save(path: "notes" | "status", body: unknown) {
    setBusy(true);
    setError("");
    try {
      await api(
        "/staff/orders/" + order.id + "/" + path,
        path === "notes" ? "PATCH" : "POST",
        body,
      );
      if (path === "notes") setEditing(false);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      reload();
      setBusy(false);
    }
  }
  return (
    <>
      {order.notes && <p>Order notes — {order.notes}</p>}
      {editable &&
        (editing ? (
          <form
            className="form"
            onSubmit={(event) => {
              event.preventDefault();
              const notes = new FormData(event.currentTarget).get("notes");
              void save("notes", { notes, previous });
            }}
          >
            <label>
              Order notes
              <textarea name="notes" defaultValue={previous} maxLength={500} />
            </label>
            <div className="inline">
              <button className="button small" disabled={busy}>
                Save notes
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setEditing(false);
                  setError("");
                }}
              >
                Close editor
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setPrevious(order.notes);
              setEditing(true);
            }}
          >
            Edit notes
          </button>
        ))}
      {!!order.next_statuses?.length && (
        <form
          className="form"
          key={order.status}
          onSubmit={(event) => {
            event.preventDefault();
            const status = new FormData(event.currentTarget).get("status");
            if (
              status === "cancelled" &&
              !window.confirm("Cancel order " + order.number + "?")
            )
              return;
            void save("status", { status });
          }}
        >
          <label>
            Change status
            <select name="status" defaultValue="" required>
              <option value="" disabled>
                Select a status
              </option>
              {order.next_statuses.map((status) => (
                <option key={status} value={status}>
                  {title(status)}
                </option>
              ))}
            </select>
          </label>
          <button className="button small" disabled={busy}>
            Update status
          </button>
        </form>
      )}
      <ErrorText message={error} />
    </>
  );
}
function AdminOrders() {
  const { data, error, reload } = useData<Order[]>("/staff/orders", 10000);
  return (
    <>
      <ErrorText message={error} />
      <div className="summary-grid">
        {data?.map((order) => (
          <article className="panel" key={order.id}>
            <h3>
              {order.number} · {title(order.status)}
            </h3>
            <p>
              {order.table_number ? "Table " + order.table_number : "Takeaway"}
            </p>
            <OrderItems order={order} />
            <strong>{currency(order.total)}</strong>
            <OrderEditor order={order} reload={reload} />
          </article>
        ))}
      </div>
    </>
  );
}
function KitchenSupport() {
  const { data, error, reload } = useData<
    { id: string; message: string; number: string; username: string }[]
  >("/staff/kitchen-support", 8000);
  const [message, setMessage] = useState("");
  return (
    <>
      <ErrorText message={error || message} />
      {data?.length
        ? data.map((request) => (
            <article className="panel" key={request.id}>
              <h3>
                {request.number} ? {request.username}
              </h3>
              <p>{request.message}</p>
              <button
                onClick={async () => {
                  try {
                    await api(
                      "/staff/kitchen-support/" + request.id + "/resolve",
                      "POST",
                      {},
                    );
                    reload();
                  } catch (error) {
                    setMessage((error as Error).message);
                  }
                }}
              >
                Resolve request
              </button>
            </article>
          ))
        : data && <p>No open kitchen requests.</p>}
    </>
  );
}
export function Admin() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const section = pathname.split("/")[2] || "dashboard";
  return (
    <div className="admin-layout">
      <aside className="no-print">
        <label className="admin-section-picker">
          Administration section
          <select
            value={section}
            onChange={(e) => navigate("/admin/" + e.target.value)}
          >
            {sections.map((key) => (
              <option value={key} key={key}>
                {key === "qr-codes" ? "QR codes" : title(key)}
              </option>
            ))}
          </select>
        </label>
        <nav aria-label="Administration">
          {sections.map((key) => (
            <Link
              className={section === key ? "selected" : ""}
              to={"/admin/" + key}
              key={key}
            >
              {key === "qr-codes" ? "QR codes" : title(key)}
            </Link>
          ))}
        </nav>
      </aside>
      <div className="admin-content">
        <h1>{section === "qr-codes" ? "Table QR codes" : title(section)}</h1>
        {section === "reports" || section === "dashboard" ? (
          <ReportView />
        ) : section === "qr-codes" ? (
          <QrCodes />
        ) : section === "kitchen-support" ? (
          <KitchenSupport />
        ) : section === "inventory" ? (
          <Inventory />
        ) : section === "orders" ? (
          <AdminOrders />
        ) : section === "customers" ? (
          <p>
            Guest ordering is account-free. Order details are available to
            authorized staff in Orders.
          </p>
        ) : section === "roles" ? (
          <article className="panel">
            <p>
              Owner, administrator and manager roles can use operational
              dashboards. The owner manages administrators. Administrators
              manage operational accounts.
            </p>
            <p>
              Kitchen updates preparation. Waiters manage dining sessions and
              service. Cashiers record counter payments and close served orders.
              Managers record refunds.
            </p>
            <ReadOnly section={section} />
          </article>
        ) : forms[section] ? (
          <Management key={section} section={section} />
        ) : ["payments", "audit-logs"].includes(section) ? (
          <ReadOnly key={section} section={section} />
        ) : (
          <p>Section not found.</p>
        )}
      </div>
    </div>
  );
}
