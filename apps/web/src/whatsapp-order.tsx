import { useState, type FormEvent, type RefObject } from "react";
import { api, currency, type CartLine, type Option } from "./data";

export function WhatsAppOrder({
  dialog,
  item,
  name,
  options,
  available,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  item: CartLine;
  name: string;
  options: Option[];
  available: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !available) return;
    const values = new FormData(event.currentTarget);
    const customer = String(values.get("customer") ?? "").trim();
    const phone = String(values.get("phone") ?? "").trim();
    if (
      !customer ||
      !/^[+\d(). -]{7,25}$/.test(phone) ||
      phone.replace(/\D/g, "").length < 7
    ) {
      setError("Enter your name and a valid contact number.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const quote = await api<{ total: number }>("/checkout/quote", "POST", {
        key: crypto.randomUUID(),
        mode: "takeaway",
        method: "counter",
        items: [item],
        coupon: "",
        notes: "",
      });
      if (!dialog.current?.open) return;
      const customizations = options.filter((option) =>
        item.options.includes(option.id),
      );
      const pickup = String(values.get("pickup") ?? "").trim();
      const message = [
        "Hello Meridien Cafe, I'd like to request a takeaway order.",
        `${item.quantity} × ${name}`,
        customizations.length &&
          `Customizations: ${customizations.map((option) => option.name).join(", ")}`,
        item.notes.trim() && `Instructions: ${item.notes.trim()}`,
        `Quoted total: ${currency(quote.total)}`,
        `Customer: ${customer}`,
        `Contact number: ${phone}`,
        pickup && `Preferred pickup: ${pickup}`,
        "Please confirm availability and pickup time.",
      ]
        .filter(Boolean)
        .join("\n");
      window.location.assign(
        `https://wa.me/94779119797?text=${encodeURIComponent(message)}`,
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The order could not be quoted.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="product-dialog"
      aria-labelledby="whatsapp-title"
      onClose={() => setError("")}
    >
      <h2 id="whatsapp-title">Order on WhatsApp</h2>
      <p>
        {item.quantity} × {name}
      </p>
      <p>
        Review and send your takeaway request in WhatsApp. The cafe will confirm
        it there.
      </p>
      <form className="form" onSubmit={(event) => void submit(event)}>
        <label>
          Your name
          <input name="customer" autoComplete="name" required maxLength={80} />
        </label>
        <label>
          Contact number
          <input
            name="phone"
            type="tel"
            autoComplete="tel"
            required
            maxLength={25}
          />
        </label>
        <label>
          Preferred pickup time (optional)
          <input name="pickup" maxLength={80} />
        </label>
        {error && <p role="alert">{error}</p>}
        {!available && <p role="status">This dish is currently unavailable.</p>}
        <div className="inline">
          <button
            type="button"
            className="secondary"
            onClick={() => dialog.current?.close()}
          >
            Cancel
          </button>
          <button className="button" disabled={busy || !available}>
            {busy ? "Checking availability…" : "Continue to WhatsApp"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
