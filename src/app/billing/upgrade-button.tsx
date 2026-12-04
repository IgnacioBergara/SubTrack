"use client";

import { useState } from "react";
import { errorMessagesFrom, FALLBACK_MESSAGE } from "../_ui/error-messages";
import { FormErrors } from "../_ui/form-errors";
import { buttonClass } from "../_ui/styles";

/**
 * RF-13: pide un checkout a la API y lleva al usuario a la página de pago de Stripe. El
 * plan no cambia acá: lo cambia el webhook firmado cuando Stripe confirma el pago.
 */
export function UpgradeButton() {
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, setPending] = useState(false);

  async function upgrade() {
    setPending(true);
    setErrors([]);
    try {
      const response = await fetch("/api/billing/checkout", { method: "POST" });
      const body: unknown = await response.json().catch(() => null);
      const url = (body as { url?: unknown } | null)?.url;
      if (response.ok && typeof url === "string") {
        window.location.assign(url);
        return;
      }
      setErrors(errorMessagesFrom(body));
    } catch {
      setErrors([FALLBACK_MESSAGE]);
    }
    setPending(false);
  }

  return (
    <div className="flex flex-col gap-3">
      <FormErrors errors={errors} />
      <div>
        <button type="button" onClick={upgrade} disabled={pending} className={buttonClass}>
          Pasar a Pro
        </button>
      </div>
    </div>
  );
}
