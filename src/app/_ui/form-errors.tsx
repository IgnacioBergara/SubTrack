import Link from "next/link";

/**
 * Los errores de un formulario o de una acción. Se monta solo cuando hay errores: un
 * role="alert" que aparece con texto lo anuncian los lectores de pantalla (RNF-12), y así
 * una página nunca muestra dos avisos vacíos a la vez. Con `upgrade`, el plan no permite
 * la acción y el aviso lleva a la pantalla de plan (RF-12).
 */
export function FormErrors({ errors, upgrade = false }: { errors: string[]; upgrade?: boolean }) {
  if (errors.length === 0) return null;

  return (
    <div
      role="alert"
      className="flex flex-col gap-2 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800"
    >
      <ul className="flex flex-col gap-1">
        {errors.map((message) => (
          <li key={message}>{message}</li>
        ))}
      </ul>
      {upgrade && (
        <Link href="/billing" className="font-semibold underline underline-offset-2">
          Ver el plan Pro
        </Link>
      )}
    </div>
  );
}
