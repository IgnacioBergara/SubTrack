/**
 * Los errores de un formulario. La región queda siempre montada, para que los lectores
 * de pantalla anuncien los mensajes cuando aparecen (RNF-12).
 */
export function FormErrors({ errors }: { errors: string[] }) {
  return (
    <div
      role="alert"
      className={
        errors.length > 0
          ? "rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800"
          : ""
      }
    >
      {errors.length > 0 && (
        <ul className="flex flex-col gap-1">
          {errors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
