/**
 * Clases compartidas de la interfaz. Los colores cumplen contraste AA sobre fondo blanco
 * (RNF-12) y todo control muestra el foco al navegar con el teclado.
 */
const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700";

export const labelClass = "text-sm font-medium text-gray-900";

export const inputClass = `rounded-md border border-gray-500 bg-white px-3 py-2 text-gray-900 ${focusRing}`;

export const buttonClass = `rounded-md bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800 disabled:opacity-60 ${focusRing}`;

export const secondaryButtonClass = `rounded-md border border-gray-500 bg-white px-3 py-1.5 text-sm font-medium text-gray-900 hover:bg-gray-100 ${focusRing}`;

export const dangerButtonClass = `rounded-md bg-red-700 px-4 py-2 font-semibold text-white hover:bg-red-800 disabled:opacity-60 ${focusRing}`;
