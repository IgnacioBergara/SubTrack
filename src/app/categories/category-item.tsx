"use client";

import { useRouter } from "next/navigation";
import { createContext, type FormEvent, type ReactNode, useContext, useState } from "react";
import { FALLBACK_MESSAGE } from "../_ui/error-messages";
import { FormErrors } from "../_ui/form-errors";
import { buttonClass, inputClass, secondaryButtonClass } from "../_ui/styles";
import { type CategoryFailure, categoryFailure, sendName } from "./category-request";

const NO_FAILURE: CategoryFailure = { errors: [], upgrade: false };

/** Un solo aviso para las acciones de todas las categorías, arriba de la lista. */
const ShowFailure = createContext<(failure: CategoryFailure) => void>(() => {});

export function CategoryErrorsProvider({ children }: { children: ReactNode }) {
  const [failure, setFailure] = useState(NO_FAILURE);
  return (
    <ShowFailure.Provider value={setFailure}>
      <FormErrors errors={failure.errors} upgrade={failure.upgrade} />
      {children}
    </ShowFailure.Provider>
  );
}

/**
 * RF-10: una categoría de la lista, con renombrar en el lugar y borrar. Borrar se confirma
 * y el servidor lo rechaza si la categoría todavía tiene suscripciones.
 */
export function CategoryItem({
  id,
  name,
  canRename,
}: {
  id: string;
  name: string;
  canRename: boolean;
}) {
  const router = useRouter();
  const showFailure = useContext(ShowFailure);
  const [renaming, setRenaming] = useState(false);
  const [pending, setPending] = useState(false);

  /** Corre un pedido; devuelve true si salió bien. */
  async function run(request: () => Promise<Response>): Promise<boolean> {
    setPending(true);
    try {
      const response = await request();
      if (!response.ok) {
        showFailure(await categoryFailure(response));
        return false;
      }
      showFailure(NO_FAILURE);
      router.refresh();
      return true;
    } catch {
      showFailure({ errors: [FALLBACK_MESSAGE], upgrade: false });
      return false;
    } finally {
      setPending(false);
    }
  }

  async function rename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const newName = String(new FormData(event.currentTarget).get("name"));
    const renamed = await run(() => sendName(`/api/categories/${id}`, "PATCH", newName));
    if (renamed) setRenaming(false);
  }

  async function remove() {
    if (!window.confirm(`¿Borrar la categoría ${name}?`)) return;
    await run(() => fetch(`/api/categories/${id}`, { method: "DELETE" }));
  }

  if (renaming) {
    const inputId = `rename-${id}`;
    return (
      <li className="p-3">
        <form onSubmit={rename} noValidate className="flex flex-wrap items-center gap-2">
          <label htmlFor={inputId} className="sr-only">
            Nuevo nombre de {name}
          </label>
          <input
            id={inputId}
            name="name"
            defaultValue={name}
            autoFocus
            className={`${inputClass} flex-1 sm:max-w-xs`}
          />
          <button type="submit" disabled={pending} className={buttonClass}>
            Guardar
          </button>
          <button type="button" onClick={() => setRenaming(false)} className={secondaryButtonClass}>
            Cancelar
          </button>
        </form>
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 p-3">
      <span className="font-medium text-gray-900">{name}</span>
      <div className="flex gap-2">
        {canRename && (
          <button
            type="button"
            onClick={() => setRenaming(true)}
            aria-label={`Renombrar ${name}`}
            className={secondaryButtonClass}
          >
            Renombrar
          </button>
        )}
        <button
          type="button"
          onClick={remove}
          disabled={pending}
          aria-label={`Borrar ${name}`}
          className={secondaryButtonClass}
        >
          Borrar
        </button>
      </div>
    </li>
  );
}
