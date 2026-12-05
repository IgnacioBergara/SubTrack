"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import type { CategoryView } from "@/application/category-view";
import type { SubscriptionView } from "@/application/subscription-view";
import { BILLING_CYCLES } from "@/domain/billing-cycle";
import { errorMessage, errorMessagesFrom, FALLBACK_MESSAGE } from "../_ui/error-messages";
import { FormErrors } from "../_ui/form-errors";
import { amountInputValue, cycleLabel, toCents } from "../_ui/format";
import { buttonClass, inputClass, labelClass } from "../_ui/styles";

/**
 * RF-06: alta de una suscripción contra la API. Con `subscription`, la edita (RF-08) y
 * vuelve al listado. El importe se escribe en unidades y viaja en centavos (ADR 0003);
 * el resto de las reglas las valida el servidor (RNF-04). Con `categories`, suma el selector
 * de categoría (RF-10); sin ninguna, el campo no se manda y la categoría queda como estaba.
 */
export function SubscriptionForm({
  subscription,
  categories = [],
}: {
  subscription?: SubscriptionView;
  categories?: CategoryView[];
}) {
  const router = useRouter();
  const [errors, setErrors] = useState<string[]>([]);
  // RF-12: un 403 es siempre del plan; el aviso suma el link al plan Pro.
  const [upgrade, setUpgrade] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    const amountCents = toCents(String(form.get("amount")));
    if (amountCents === null) {
      setErrors([errorMessage("AMOUNT_INVALID")]);
      setUpgrade(false);
      return;
    }

    setPending(true);
    setErrors([]);
    setUpgrade(false);
    try {
      const response = await fetch(
        subscription ? `/api/subscriptions/${subscription.id}` : "/api/subscriptions",
        {
          method: subscription ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: String(form.get("name")),
            amountCents,
            currency: String(form.get("currency")),
            cycle: String(form.get("cycle")),
            startDate: String(form.get("startDate")),
            ...(categories.length > 0 && { categoryId: String(form.get("categoryId")) || null }),
          }),
        },
      );
      if (!response.ok) {
        setUpgrade(response.status === 403);
        setErrors(errorMessagesFrom(await response.json().catch(() => null)));
        return;
      }
      if (subscription) {
        router.push("/subscriptions");
      } else {
        formElement.reset();
      }
      router.refresh();
    } catch {
      setErrors([FALLBACK_MESSAGE]);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-1">
        <label htmlFor="name" className={labelClass}>
          Nombre
        </label>
        <input
          id="name"
          name="name"
          defaultValue={subscription?.name}
          required
          className={inputClass}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="amount" className={labelClass}>
          Importe
        </label>
        <input
          id="amount"
          name="amount"
          inputMode="decimal"
          defaultValue={subscription && amountInputValue(subscription.amountCents)}
          required
          aria-describedby="amount-hint"
          className={inputClass}
        />
        <p id="amount-hint" className="text-sm text-gray-700">
          Por ejemplo 10,99.
        </p>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="currency" className={labelClass}>
          Moneda
        </label>
        <input
          id="currency"
          name="currency"
          defaultValue={subscription?.currency ?? "USD"}
          maxLength={3}
          autoCapitalize="characters"
          required
          className={inputClass}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="cycle" className={labelClass}>
          Ciclo
        </label>
        <select
          id="cycle"
          name="cycle"
          defaultValue={subscription?.cycle ?? "monthly"}
          className={inputClass}
        >
          {BILLING_CYCLES.map((cycle) => (
            <option key={cycle} value={cycle}>
              {cycleLabel(cycle)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="startDate" className={labelClass}>
          Fecha de inicio
        </label>
        <input
          id="startDate"
          name="startDate"
          type="date"
          defaultValue={subscription?.startDate}
          required
          className={inputClass}
        />
      </div>
      {categories.length > 0 && (
        <div className="flex flex-col gap-1">
          <label htmlFor="categoryId" className={labelClass}>
            Categoría
          </label>
          <select
            id="categoryId"
            name="categoryId"
            defaultValue={subscription?.categoryId ?? ""}
            className={inputClass}
          >
            <option value="">Sin categoría</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="sm:col-span-2">
        <FormErrors errors={errors} upgrade={upgrade} />
      </div>

      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className={buttonClass}>
          {subscription ? "Guardar cambios" : "Agregar"}
        </button>
      </div>
    </form>
  );
}
