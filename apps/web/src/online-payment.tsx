import { useState, type FormEvent } from "react";
import { api, useData } from "./data";

export function OnlinePayment({ order }: { order: string }) {
  const config = useData<{ enabled: boolean }>("/payhere/status");
  const [error, setError] = useState("");
  if (!config.data?.enabled) return null;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      const params = Object.fromEntries(new FormData(e.currentTarget));
      const { action, fields } = await api<{
        action: string;
        fields: Record<string, string>;
      }>("/payhere/init", "POST", { ...params, order });
      if (action !== "https://sandbox.payhere.lk/pay/checkout")
        throw new Error("Invalid gateway.");
      const form = document.createElement("form");
      form.method = "POST";
      form.action = action;
      for (const [key, value] of Object.entries(fields)) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = key;
        input.value = value;
        form.appendChild(input);
      }
      document.body.appendChild(form);
      form.submit();
    } catch (error) {
      setError((error as Error).message);
    }
  }
  return (
    <details className="no-print">
      <summary>PayHere sandbox checkout</summary>
      <form className="form" onSubmit={submit}>
        {[
          ["first_name", "First name"],
          ["last_name", "Last name"],
          ["email", "Email"],
          ["phone", "Phone"],
          ["address", "Billing address"],
          ["city", "City"],
        ].map(([name, label]) => (
          <label key={name}>
            {label}
            <input
              name={name}
              type={
                name === "email" ? "email" : name === "phone" ? "tel" : "text"
              }
              maxLength={100}
              required
            />
          </label>
        ))}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="button">Continue to sandbox</button>
      </form>
    </details>
  );
}
