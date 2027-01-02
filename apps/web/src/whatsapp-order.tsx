import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { api, currency, useData, type CartLine, type Option } from "./data";
import { whatsappLink } from "./cafe-contact";

const modes = {
  "dine-in": "Dine In",
  takeaway: "Take Away",
  delivery: "Home Delivery",
} as const;
type Mode = keyof typeof modes;
type OrderDetails = { item?: CartLine; name: string; options?: Option[] };

export function WhatsAppOrder({
  available,
  compact = false,
  ...details
}: OrderDetails & { available: boolean; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={compact ? "button small" : "button whatsapp-buy"}
        disabled={!available}
        aria-haspopup="dialog"
        onClick={(event) => {
          if (event.currentTarget.form?.reportValidity() !== false) setOpen(true);
        }}
      >
        Buy now
      </button>
      {open && createPortal(
        <OrderDialog {...details} onClose={() => setOpen(false)} />,
        document.body,
      )}
    </>
  );
}

function OrderDialog({
  item, name, options = [], onClose,
}: OrderDetails & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [mode, setMode] = useState<Mode | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const delivery = mode === "delivery";
  const config = useData<{ deliveryFee: number }>(delivery ? "/checkout/whatsapp" : "");
  const deliveryFee = config.data?.deliveryFee;

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (busy || !mode || (delivery && deliveryFee == null)) return;

    const form = new FormData(event.currentTarget);
    const value = (field: string) => String(form.get(field) ?? "").trim();
    const customer = value("name");
    const mobile = value("mobile");
    if (!customer || (delivery && !value("address"))) {
      setError("Enter your name and the address if you selected Home Delivery.");
      return;
    }
    if (!/^\+?[0-9 .()-]+$/.test(mobile) || !/^\d{7,15}$/.test(mobile.replace(/\D/g, ""))) {
      setError("Enter a valid mobile number.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const pricing = item
        ? await api<{ total: number; deliveryFee: number }>("/checkout/whatsapp", "POST", { mode, item })
        : null;
      if (!dialog.current?.open) return;
      const addons = options.filter((option) => item?.options.includes(option.id));
      const fee = pricing?.deliveryFee ?? deliveryFee ?? 0;
      const message = [
        "Hello Meridien Cafe, I'd like to place an order.",
        `Order type: ${modes[mode]}`,
        `${item?.quantity ?? 1} × ${name}`,
        addons.length > 0 && `Customizations: ${addons.map((option) => option.name).join(", ")}`,
        item?.notes.trim() && `Instructions: ${item.notes.trim()}`,
        `Name: ${customer}`,
        `Mobile number: ${mobile}`,
        mode === "dine-in" && value("table") && `Table number: ${value("table")}`,
        mode === "takeaway" && value("pickup") && `Preferred pickup time: ${value("pickup")}`,
        delivery && `Home address: ${value("address")}`,
        delivery && value("location") && `Delivery location: ${value("location")}`,
        delivery && value("landmark") && `Landmark: ${value("landmark")}`,
        delivery && `Delivery charge: ${currency(fee)}`,
        delivery && "Payment: Cash on delivery",
        pricing ? `Quoted total: ${currency(pricing.total)}` : "Please confirm the dish price.",
        "Please confirm the order on WhatsApp.",
      ].filter(Boolean).join("\n");
      window.location.assign(whatsappLink(message));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The order could not be quoted.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} className="product-dialog" aria-labelledby={titleId} onClose={onClose}>
      <h2 id={titleId}>How would you like to order?</h2>
      <p>{item?.quantity ?? 1} × {name}</p>
      <form className="form" onSubmit={(event) => void submit(event)}>
        <fieldset className="order-modes" disabled={busy}>
          <legend>Order type</legend>
          {(Object.keys(modes) as Mode[]).map((value) => (
            <label className="order-mode" key={value}>
              <input
                type="radio"
                name="order-type"
                checked={mode === value}
                onChange={() => { setMode(value); setError(""); }}
                required
              />
              {modes[value]}
            </label>
          ))}
        </fieldset>

        {mode && (
          <>
            <label>
              Name
              <input name="name" autoComplete="name" maxLength={100} required />
            </label>
            <label>
              Mobile number
              <input name="mobile" type="tel" autoComplete="tel" maxLength={25} required />
            </label>
          </>
        )}
        {mode === "dine-in" && (
          <label>
            Table number (optional)
            <input name="table" maxLength={24} />
          </label>
        )}
        {mode === "takeaway" && (
          <label>
            Preferred pickup time (optional)
            <input name="pickup" type="time" />
          </label>
        )}
        {delivery && (
          <>
            <label>
              Home address
              <textarea name="address" autoComplete="street-address" maxLength={500} required />
            </label>
            <label>
              Delivery location link (optional)
              <input name="location" type="url" pattern="https?://.+" maxLength={500} />
            </label>
            <label>
              Landmark (optional)
              <input name="landmark" maxLength={150} />
            </label>
            {deliveryFee == null ? (
              <p role="status">{config.error || "Checking the delivery fee…"}</p>
            ) : (
              <p><strong>Delivery charge {currency(deliveryFee)}</strong> · Cash on delivery</p>
            )}
          </>
        )}

        {error && <p className="error" role="alert">{error}</p>}
        <div className="inline">
          <button type="button" className="button secondary" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button className="button whatsapp-buy" disabled={!mode || busy || (delivery && deliveryFee == null)}>
            {busy ? "Checking price…" : "Continue to WhatsApp"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
