import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  api,
  currency,
  date,
  managers,
  title,
  useData,
  type Order,
  type User,
} from "./data";
import { ErrorText, Loading, OrderItems } from "./shop";
import { Admin } from "./admin";

const areas = [
  ["kitchen", "Kitchen"],
  ["waiter", "Waiter"],
  ["cashier", "Cashier"],
  ["admin", "Administration"],
];
function Login() {
  const navigate = useNavigate();
  const { data: options } = useData<{ firebase: boolean }>("/auth/options");
  const [firebase, setFirebase] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    try {
      const user = await api<User>(
        firebase ? "/auth/firebase" : "/auth/login",
        "POST",
        {
          [firebase ? "email" : "username"]: form.get("identity"),
          password: form.get("password"),
        },
      );
      navigate(
        managers.includes(user.role) ? "/admin/dashboard" : "/" + user.role,
      );
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="shell section narrow">
      <h1>Staff sign-in</h1>
      <form className="panel form" onSubmit={submit}>
        <label>
          {firebase ? "Firebase email" : "Username"}
          <input
            key={String(firebase)}
            name="identity"
            type={firebase ? "email" : "text"}
            autoComplete="username"
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
          />
        </label>
        <ErrorText message={error} />
        <button className="button" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      {options?.firebase && (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setError("");
            setFirebase(!firebase);
          }}
        >
          {firebase ? "Sign in with a staff username" : "Sign in with Firebase"}
        </button>
      )}
    </section>
  );
}
function Account() {
  const [message, setMessage] = useState("");
  const navigate = useNavigate();
  async function change(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      await api("/auth/password", "POST", {
        current: form.get("current"),
        replacement: form.get("replacement"),
      });
      navigate("/staff/login");
    } catch (error) {
      setMessage((error as Error).message);
    }
  }
  return (
    <details className="no-print">
      <summary>Change password</summary>
      <form className="form panel" onSubmit={change}>
        <label>
          Current password
          <input
            name="current"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        <label>
          New password
          <input
            name="replacement"
            type="password"
            autoComplete="new-password"
            minLength={12}
            required
          />
        </label>
        <button>Save password</button>
        <ErrorText message={message} />
      </form>
    </details>
  );
}
export function Staff() {
  const { pathname } = useLocation();
  const area = pathname.split("/")[1];
  const login = pathname === "/staff/login";
  const user = useData<User>(login ? "" : "/auth/me");
  const navigate = useNavigate();
  const [error, setError] = useState("");
  if (login) return <Login />;
  if (user.error === "Staff sign-in required.")
    return <Navigate to="/staff/login" replace />;
  if (!user.data)
    return (
      <section className="shell section">
        {user.error ? <ErrorText message={user.error} /> : <Loading />}
      </section>
    );
  const manager = managers.includes(user.data.role);
  if (!manager && area !== user.data.role)
    return (
      <section className="shell section">
        <h1>Access denied</h1>
        <Link to={"/" + user.data.role}>Go to your workspace</Link>
      </section>
    );
  return (
    <section className="shell section staff">
      <div className="staff-bar no-print">
        <nav aria-label="Staff navigation">
          {areas
            .filter(([x]) => manager || x === area)
            .map(([key, label]) => (
              <Link
                className={key === area ? "selected" : ""}
                to={"/" + key}
                key={key}
              >
                {label}
              </Link>
            ))}
        </nav>
        <div className="inline">
          <span>
            {user.data.username} · {title(user.data.role)}
          </span>
          <Account />
          <button
            onClick={async () => {
              try {
                await api("/auth/logout", "POST", {});
                navigate("/staff/login");
              } catch (error) {
                setError((error as Error).message);
              }
            }}
          >
            Sign out
          </button>
        </div>
      </div>
      <ErrorText message={error} />
      {area === "admin" ? (
        <Admin />
      ) : (
        <Workstation key={area} area={area} manager={manager} />
      )}
    </section>
  );
}
type FloorTable = {
  id: string;
  number: string;
  capacity: number;
  active: number;
  cleaning: number;
  expires_at: number | null;
  code: string | null;
};
type Request = { id: string; number: string; kind: string; created_at: number };
type Payment = {
  id: string;
  number: string;
  amount: number;
  method: string;
  reference: string;
  created_at: number;
};
function Workstation({ area, manager }: { area: string; manager: boolean }) {
  const orders = useData<Order[]>("/staff/orders", 7000);
  const floor = useData<FloorTable[]>(
    area === "waiter" ? "/staff/tables" : "",
    7000,
  );
  const requests = useData<Request[]>(
    area === "waiter" ? "/staff/requests" : "",
    7000,
  );
  const payments = useData<Payment[]>(
    area === "cashier" ? "/staff/payments" : "",
    12000,
  );
  const [error, setError] = useState("");
  const [onlyTable, setOnlyTable] = useState("");
  const [invoice, setInvoice] = useState("");
  const [busy, setBusy] = useState(false);
  async function act(path: string, payload: unknown) {
    setError("");
    setBusy(true);
    try {
      await api(path, "POST", payload);
      orders.reload();
      if (area === "waiter") {
        requests.reload();
        floor.reload();
      }
      if (area === "cashier") payments.reload();
      return true;
    } catch (error) {
      setError((error as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  const [notifications, setNotifications] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (area !== "kitchen" || !orders.data) return;
    const received = new Set(
      orders.data.filter((x) => x.status === "received").map((x) => x.id),
    );
    const previous = seen.current;
    seen.current = received;
    const context = audio.current;
    if (
      !notifications ||
      !previous ||
      !context ||
      ![...received].some((id) => !previous.has(id))
    )
      return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime;
    oscillator.frequency.value = 740;
    gain.gain.setValueAtTime(0.08, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.23);
  }, [area, notifications, orders.data]);
  useEffect(
    () => () => {
      const context = audio.current;
      audio.current = null;
      if (context) void context.close();
    },
    [],
  );
  const all = orders.data || [];
  const visible = onlyTable
    ? all.filter((x) => x.table_number === onlyTable)
    : all;
  const selectedInvoice = all.find((x) => x.id === invoice);
  const columns =
    area === "kitchen"
      ? ["received", "confirmed", "preparing", "ready"]
      : area === "waiter"
        ? ["ready"]
        : [
            "received",
            "confirmed",
            "preparing",
            "ready",
            "served",
            "completed",
          ];
  const next: Record<string, string> = {
    received: "confirmed",
    confirmed: "preparing",
    preparing: "ready",
    ready: "served",
    served: "completed",
  };
  const labels: Record<string, string> = {
    received: "Accept order",
    confirmed: "Start preparing",
    preparing: "Mark ready",
    ready: "Mark served",
    served: "Complete order",
  };
  function ticket(order: Order) {
    const canMove =
      area === "kitchen"
        ? ["received", "confirmed", "preparing"].includes(order.status)
        : area === "waiter"
          ? order.status === "ready"
          : order.status === "served" && order.paid >= order.total;
    return (
      <article className="panel ticket" key={order.id}>
        <div className="section-head">
          <h3>{order.number}</h3>
          <span>
            {order.table_number ? "Table " + order.table_number : "Takeaway"}
          </span>
        </div>
        <p className="meta">
          {date(order.created_at)} · {order.estimate} min estimate
        </p>
        {["received", "confirmed", "preparing"].includes(order.status) &&
          Date.now() / 1000 - order.updated_at > order.estimate * 60 && (
            <strong className="error">Delayed</strong>
          )}
        <OrderItems order={order} />
        {order.notes && <p>Order notes — {order.notes}</p>}
        {order.notes && <p>Order notes · {order.notes}</p>}
        <div className="inline">
          {canMove && (
            <button
              className="button small"
              disabled={busy}
              onClick={() =>
                void act("/staff/orders/" + order.id + "/status", {
                  status: next[order.status],
                })
              }
            >
              {labels[order.status]}
            </button>
          )}
          {area === "cashier" &&
            order.paid === 0 &&
            ["received", "confirmed"].includes(order.status) && (
              <button
                disabled={busy}
                onClick={() =>
                  void act("/staff/orders/" + order.id + "/status", {
                    status: "cancelled",
                  })
                }
              >
                Cancel order
              </button>
            )}
          {area === "cashier" && (
            <button onClick={() => setInvoice(order.id)}>Invoice</button>
          )}
        </div>
        {area === "kitchen" &&
          ["received", "confirmed", "preparing"].includes(order.status) && (
            <form
              className="inline"
              onSubmit={(e) => {
                e.preventDefault();
                void act("/staff/orders/" + order.id + "/estimate", {
                  minutes: Number(new FormData(e.currentTarget).get("minutes")),
                });
              }}
            >
              <label>
                Estimate (min)
                <input
                  type="number"
                  name="minutes"
                  min="1"
                  max="240"
                  defaultValue={order.estimate}
                  required
                />
              </label>
              <button disabled={busy}>Update</button>
            </form>
          )}
        {area === "kitchen" &&
          ["received", "confirmed", "preparing", "ready"].includes(
            order.status,
          ) && (
            <details>
              <summary>Request manager assistance</summary>
              <form
                className="form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  if (
                    await act("/staff/orders/" + order.id + "/support", {
                      message: new FormData(form).get("message"),
                    })
                  )
                    form.reset();
                }}
              >
                <label>
                  Message
                  <textarea name="message" required maxLength={300} />
                </label>
                <button disabled={busy}>Send request</button>
              </form>
            </details>
          )}
      </article>
    );
  }
  function paymentForm(entries: Order[], combined = false) {
    const due = entries.reduce(
      (sum, x) => sum + Math.max(0, x.total - x.paid),
      0,
    );
    const refund = manager && !combined && entries[0].paid > 0;
    if (!due && !refund) return null;
    return (
      <form
        className="panel form"
        key={entries.map((x) => x.id + "-" + x.paid).join(":")}
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const isRefund = form.get("action") === "refund";
          const allocation = combined
            ? entries
                .filter((x) => x.total > x.paid)
                .map((x) => ({ orderId: x.id, amount: x.total - x.paid }))
            : [
                {
                  orderId: entries[0].id,
                  amount: Math.round(Number(form.get("amount")) * 100),
                },
              ];
          if (
            confirm(isRefund ? "Record this refund?" : "Record this payment?")
          )
            void act("/staff/payments", {
              entries: allocation,
              refund: isRefund,
              method: form.get("method"),
              reference: form.get("reference"),
            });
        }}
      >
        <h3>
          {combined ? "Combined table bill" : entries[0].number} ·{" "}
          {currency(due)} due
        </h3>
        {!combined && (
          <label>
            Amount in LKR
            <input
              name="amount"
              type="number"
              step=".01"
              min=".01"
              defaultValue={(due || entries[0].paid) / 100}
              required
            />
          </label>
        )}
        <label>
          Payment method
          <select name="method">
            <option value="cash">Cash</option>
            <option value="card">Counter card payment</option>
          </select>
        </label>
        <label>
          Transaction reference
          <input
            name="reference"
            defaultValue={crypto.randomUUID()}
            maxLength={100}
            required
          />
        </label>
        {refund && (
          <label>
            Action
            <select name="action">
              {due > 0 && <option value="record">Record payment</option>}
              <option value="refund">Record refund</option>
            </select>
          </label>
        )}
        <button className="button" disabled={busy}>
          Save transaction
        </button>
      </form>
    );
  }
  return (
    <>
      <h1 className="no-print">
        {area === "kitchen"
          ? "Kitchen orders"
          : area === "waiter"
            ? "Dining room"
            : "Payments and orders"}
      </h1>
      {area === "kitchen" && (
        <button
          onClick={async () => {
            if (notifications) {
              setNotifications(false);
              return;
            }
            try {
              audio.current ??= new AudioContext();
              await audio.current.resume();
              setNotifications(true);
            } catch {
              setError("Notification sound is unavailable in this browser.");
            }
          }}
          aria-pressed={notifications}
          className="no-print"
        >
          {notifications ? "Mute new-order alerts" : "Enable new-order alerts"}
        </button>
      )}
      <ErrorText
        message={
          error ||
          orders.error ||
          floor.error ||
          requests.error ||
          payments.error
        }
      />
      {area === "waiter" && (
        <>
          <h2>Table sessions</h2>
          <div className="summary-grid">
            {floor.data?.map((t) => (
              <article
                className={
                  "panel table-card " +
                  (t.expires_at ? "occupied" : t.cleaning ? "cleaning" : "")
                }
                key={t.id}
              >
                <h3>Table {t.number}</h3>
                <p>
                  {t.capacity} seats ·{" "}
                  {!t.active
                    ? "Inactive"
                    : t.expires_at
                      ? "Occupied"
                      : t.cleaning
                        ? "Needs cleaning"
                        : "Available"}
                </p>
                {t.expires_at && (
                  <p>
                    Guest code <strong className="join-code">{t.code}</strong>
                    <br />
                    Expires {date(t.expires_at)}
                  </p>
                )}
                {t.active &&
                  (t.cleaning && !t.expires_at ? (
                    <button
                      disabled={busy}
                      onClick={() =>
                        void act("/staff/tables/" + t.id + "/cleaning", {
                          cleaning: 0,
                        })
                      }
                    >
                      Mark clean
                    </button>
                  ) : (
                    <button
                      disabled={busy}
                      onClick={() =>
                        void act("/staff/tables/" + t.id + "/session", {
                          action: t.expires_at ? "close" : "open",
                        })
                      }
                    >
                      {t.expires_at ? "Close session" : "Open session"}
                    </button>
                  ))}
              </article>
            ))}
          </div>
          <h2>Guest requests</h2>
          {requests.data?.length ? (
            <div className="summary-grid">
              {requests.data.map((r) => (
                <article className="panel" key={r.id}>
                  <h3>
                    Table {r.number} · {title(r.kind)}
                  </h3>
                  <p>{date(r.created_at)}</p>
                  <button
                    disabled={busy}
                    onClick={() =>
                      void act("/staff/requests/" + r.id + "/resolve", {})
                    }
                  >
                    Resolve request
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <p>No open requests.</p>
          )}
        </>
      )}
      {area === "cashier" && (
        <div className="no-print">
          <label>
            Filter by table{" "}
            <select
              value={onlyTable}
              onChange={(e) => setOnlyTable(e.target.value)}
            >
              <option value="">All orders</option>
              {[...new Set(all.map((o) => o.table_number).filter(Boolean))].map(
                (t) => (
                  <option key={t!} value={t!}>
                    {t}
                  </option>
                ),
              )}
            </select>
          </label>
          <h2>Outstanding bills</h2>
          <div className="summary-grid">
            {onlyTable &&
              visible.filter((o) => o.total > o.paid).length > 1 &&
              paymentForm(visible, true)}
            {visible
              .filter((o) => o.total > o.paid)
              .map((o) => (
                <div key={o.id}>{paymentForm([o])}</div>
              ))}
          </div>
          <details>
            <summary>
              Today’s transactions ·{" "}
              {currency(
                payments.data?.reduce((sum, p) => sum + p.amount, 0) || 0,
              )}
            </summary>
            <ul>
              {payments.data?.map((p) => (
                <li key={p.id}>
                  {p.number} · {title(p.method)} · {currency(p.amount)} ·{" "}
                  {p.reference}
                </li>
              ))}
            </ul>
          </details>
        </div>
      )}
      {selectedInvoice && (
        <article className="panel printable">
          <h2>Meredian Cafe · Invoice {selectedInvoice.number}</h2>
          <p>
            {date(selectedInvoice.created_at)} ·{" "}
            {selectedInvoice.table_number
              ? "Table " + selectedInvoice.table_number
              : "Takeaway"}
          </p>
          <OrderItems order={selectedInvoice} />
          <p>
            Total {currency(selectedInvoice.total)} · Paid{" "}
            {currency(selectedInvoice.paid)} · Balance{" "}
            {currency(selectedInvoice.total - selectedInvoice.paid)}
          </p>
          <div className="inline no-print">
            <button onClick={() => window.print()}>Print / save invoice</button>
            <button onClick={() => setInvoice("")}>Close invoice</button>
          </div>
          {manager && selectedInvoice.paid > 0 && (
            <div className="no-print">{paymentForm([selectedInvoice])}</div>
          )}
        </article>
      )}
      {area === "waiter" && <h2>Ready for service</h2>}
      {!orders.data && !orders.error ? (
        <Loading />
      ) : (
        <div
          className={
            (area === "kitchen" ? "kanban" : "summary-grid") + " no-print"
          }
        >
          {area === "kitchen"
            ? columns.map((status) => (
                <section key={status}>
                  <h2>{title(status)}</h2>
                  {all.filter((o) => o.status === status).map(ticket)}
                </section>
              ))
            : visible.filter((o) => columns.includes(o.status)).map(ticket)}
        </div>
      )}
      {area === "kitchen" && (
        <details className="no-print">
          <summary>Served and completed orders</summary>
          <div className="summary-grid">
            {all
              .filter((o) => ["served", "completed"].includes(o.status))
              .map(ticket)}
          </div>
        </details>
      )}
    </>
  );
}
