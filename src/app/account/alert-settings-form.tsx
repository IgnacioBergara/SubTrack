"use client";

import { type FormEvent, useState } from "react";
import { errorMessage, errorMessagesFrom, FALLBACK_MESSAGE } from "../_ui/error-messages";
import { FormErrors } from "../_ui/form-errors";
import { buttonClass, inputClass, labelClass } from "../_ui/styles";

/** Solo dígitos: "2,5" o "siete" no son una cantidad de días. El rango lo valida el servidor. */
function toDays(text: string): number | null {
  return /^\d+$/.test(text.trim()) ? Number(text.trim()) : null;
}

/** RF-14 / RN-09: cuántos días antes de cada renovación llega el aviso. */
export function AlertSettingsForm({ alertDaysBefore }: { alertDaysBefore: number }) {
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    const days = toDays(String(new FormData(event.currentTarget).get("alertDaysBefore")));
    if (days === null) {
      setErrors([errorMessage("ALERT_DAYS_INVALID")]);
      return;
    }

    setPending(true);
    setErrors([]);
    try {
      const response = await fetch("/api/account/alerts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alertDaysBefore: days }),
      });
      if (response.ok) setSaved(true);
      else setErrors(errorMessagesFrom(await response.json().catch(() => null)));
    } catch {
      setErrors([FALLBACK_MESSAGE]);
    } finally {
      setPending(false);
    }
  }

  return (
    // noValidate: las reglas y sus mensajes vienen del servidor (RNF-04).
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor="alertDaysBefore" className={labelClass}>
          Días de aviso
        </label>
        {/* Texto con teclado numérico: un type="number" esconde lo que el usuario escribió mal. */}
        <input
          id="alertDaysBefore"
          name="alertDaysBefore"
          type="text"
          inputMode="numeric"
          defaultValue={alertDaysBefore}
          aria-describedby="alertDaysBefore-hint"
          className={`${inputClass} w-24`}
        />
        <p id="alertDaysBefore-hint" className="text-sm text-gray-700">
          Antes de cada renovación, entre 1 y 30 días.
        </p>
      </div>

      <FormErrors errors={errors} />

      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className={buttonClass}>
          Guardar
        </button>
        <p role="status" className="text-sm text-gray-700">
          {saved ? "Guardado." : ""}
        </p>
      </div>
    </form>
  );
}
