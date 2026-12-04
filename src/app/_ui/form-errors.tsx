/**
 * Los errores de un formulario o de una acción. Se monta solo cuando hay errores: un
 * role="alert" que aparece con texto lo anuncian los lectores de pantalla (RNF-12), y así
 * una página nunca muestra dos avisos vacíos a la vez.
 */
export function FormErrors({ errors }: { errors: string[] }) {
  if (errors.length === 0) return null;

  return (
    <div
      role="alert"
      className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800"
    >
      <ul className="flex flex-col gap-1">
        {errors.map((message) => (
          <li key={message}>{message}</li>
        ))}
      </ul>
    </div>
  );
}
