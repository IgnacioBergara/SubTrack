"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { errorMessagesFrom, FALLBACK_MESSAGE } from "../_ui/error-messages";
import { FormErrors } from "../_ui/form-errors";
import { dangerButtonClass, inputClass, labelClass } from "../_ui/styles";

const CONFIRMATION = "¿Borrar tu cuenta? Se borran todas tus suscripciones y no se puede deshacer.";

/**
 * RF-16: borra la cuenta con la contraseña actual. Es irreversible, así que además se
 * confirma. Al terminar, la sesión ya no existe y el usuario vuelve al login.
 */
export function DeleteAccountForm() {
  const router = useRouter();
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password"));
    if (!window.confirm(CONFIRMATION)) return;

    setPending(true);
    setErrors([]);
    try {
      const response = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (response.ok) {
        router.replace("/login?account=deleted");
        router.refresh();
        return;
      }
      setErrors(errorMessagesFrom(await response.json().catch(() => null)));
    } catch {
      setErrors([FALLBACK_MESSAGE]);
    }
    setPending(false);
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor="currentPassword" className={labelClass}>
          Contraseña actual
        </label>
        <input
          id="currentPassword"
          name="password"
          type="password"
          autoComplete="current-password"
          className={`${inputClass} sm:max-w-xs`}
        />
      </div>

      <FormErrors errors={errors} />

      <div>
        <button type="submit" disabled={pending} className={dangerButtonClass}>
          Borrar mi cuenta
        </button>
      </div>
    </form>
  );
}
