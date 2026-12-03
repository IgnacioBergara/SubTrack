/**
 * Prisma representa una columna DATE como la medianoche UTC de ese día.
 * Convertir siempre en UTC evita que la fecha se corra según la zona horaria del servidor.
 */
export function fromIsoDate(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}
