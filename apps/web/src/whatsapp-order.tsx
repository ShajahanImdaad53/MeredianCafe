import { useState } from "react";
import { api, currency, type CartLine, type Option } from "./data";
import { whatsappLink } from "./cafe-contact";

export function WhatsAppOrder({
  item,
  name,
  options = [],
  available,
  compact = false,
}: {
  item: CartLine;
  name: string;
  options?: Option[];
  available: boolean;
  compact?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function buy() {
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
      const addons = options.filter((option) => item.options.includes(option.id));
      const message = [
        "Hello Meridien Cafe, I'd like to order for takeaway.",
        `${item.quantity} × ${name}`,
        addons.length > 0 && `Customizations: ${addons.map((option) => option.name).join(", ")}`,
        item.notes.trim() && `Instructions: ${item.notes.trim()}`,
        `Quoted total: ${currency(quote.total)}`,
        "Please confirm availability and pickup time.",
      ].filter(Boolean).join("\n");
      window.location.assign(whatsappLink(message));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The order could not be quoted.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={compact ? "button small" : "button whatsapp-buy"}
        disabled={busy || !available}
        onClick={(event) => {
          if (event.currentTarget.form?.reportValidity() !== false) void buy();
        }}
      >
        {busy ? "Opening WhatsApp…" : "Buy now"}
      </button>
      {error && <p className="order-action-error" role="alert">{error}</p>}
    </>
  );
}
