"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, type ReactNode, useContext, useState } from "react";
import type { SubscriptionStatus } from "@/domain/subscription";
import type { StatusAction } from "@/domain/subscription-status";
import { errorMessagesFrom, FALLBACK_MESSAGE } from "../_ui/error-messages";
import { FormErrors } from "../_ui/form-errors";
import { statusActionLabel, statusActionsFor } from "../_ui/status-actions";
import { secondaryButtonClass } from "../_ui/styles";

/** Un solo aviso para las acciones de todas las filas, arriba de la tabla. */
const ShowErrors = createContext<(errors: string[], upgrade?: boolean) => void>(() => {});

export function ActionErrorsProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState({ errors: [] as string[], upgrade: false });
  return (
    <ShowErrors.Provider value={(errors, upgrade = false) => setNotice({ errors, upgrade })}>
      <FormErrors errors={notice.errors} upgrade={notice.upgrade} />
      {children}
    </ShowErrors.Provider>
  );
}

/** Cancelar es definitivo (RN-06) y borrar no se puede deshacer: los dos se confirman. */
const CONFIRMATIONS: Partial<Record<StatusAction | "delete", (name: string) => string>> = {
  cancel: (name) => `¿Cancelar ${name}? Una suscripción cancelada no se puede reanudar.`,
  delete: (name) => `¿Borrar ${name}? No se puede deshacer.`,
};

/** RF-08 / RF-09: editar, cambiar el estado o borrar una suscripción desde su fila. */
export function SubscriptionActions({
  id,
  name,
  status,
}: {
  id: string;
  name: string;
  status: SubscriptionStatus;
}) {
  const router = useRouter();
  const showErrors = useContext(ShowErrors);
  const [pending, setPending] = useState(false);

  async function run(kind: StatusAction | "delete", request: () => Promise<Response>) {
    const confirmation = CONFIRMATIONS[kind];
    if (confirmation && !window.confirm(confirmation(name))) return;

    setPending(true);
    try {
      const response = await request();
      if (!response.ok) {
        // RF-12: un 403 es siempre del plan; el aviso suma el link al plan Pro.
        showErrors(
          errorMessagesFrom(await response.json().catch(() => null)),
          response.status === 403,
        );
        return;
      }
      showErrors([]);
      router.refresh();
    } catch {
      showErrors([FALLBACK_MESSAGE]);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Link
        href={`/subscriptions/${id}/edit`}
        aria-label={`Editar ${name}`}
        className={secondaryButtonClass}
      >
        Editar
      </Link>
      {statusActionsFor(status).map((action) => (
        <button
          key={action}
          type="button"
          disabled={pending}
          aria-label={`${statusActionLabel(action)} ${name}`}
          className={secondaryButtonClass}
          onClick={() =>
            run(action, () =>
              fetch(`/api/subscriptions/${id}/status`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action }),
              }),
            )
          }
        >
          {statusActionLabel(action)}
        </button>
      ))}
      <button
        type="button"
        disabled={pending}
        aria-label={`Borrar ${name}`}
        className={secondaryButtonClass}
        onClick={() => run("delete", () => fetch(`/api/subscriptions/${id}`, { method: "DELETE" }))}
      >
        Borrar
      </button>
    </div>
  );
}
