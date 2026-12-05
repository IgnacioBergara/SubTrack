"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { FALLBACK_MESSAGE } from "../_ui/error-messages";
import { FormErrors } from "../_ui/form-errors";
import { buttonClass, inputClass, labelClass } from "../_ui/styles";
import { type CategoryFailure, categoryFailure, sendName } from "./category-request";

const NO_FAILURE: CategoryFailure = { errors: [], upgrade: false };

/** RF-10: alta de una categoría. Las reglas del nombre las valida el servidor (RNF-04). */
export function NewCategoryForm() {
  const router = useRouter();
  const [failure, setFailure] = useState(NO_FAILURE);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const name = String(new FormData(formElement).get("name"));

    setPending(true);
    setFailure(NO_FAILURE);
    try {
      const response = await sendName("/api/categories", "POST", name);
      if (!response.ok) {
        setFailure(await categoryFailure(response));
        return;
      }
      formElement.reset();
      router.refresh();
    } catch {
      setFailure({ errors: [FALLBACK_MESSAGE], upgrade: false });
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor="categoryName" className={labelClass}>
          Nombre
        </label>
        <input
          id="categoryName"
          name="name"
          required
          aria-describedby="categoryName-hint"
          className={`${inputClass} sm:max-w-xs`}
        />
        <p id="categoryName-hint" className="text-sm text-gray-700">
          Hasta 40 caracteres, sin repetir.
        </p>
      </div>

      <FormErrors errors={failure.errors} upgrade={failure.upgrade} />

      <div>
        <button type="submit" disabled={pending} className={buttonClass}>
          Crear
        </button>
      </div>
    </form>
  );
}
