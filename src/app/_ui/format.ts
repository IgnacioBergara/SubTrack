import type { BillingCycle } from "@/domain/billing-cycle";
import type { SubscriptionStatus } from "@/domain/subscription";

/** Un importe en centavos con su moneda, con coma decimal (ADR 0003). */
export function formatMoney(cents: number, currency: string): string {
  // Pendiente (RF-07)
  void [cents, currency];
  throw new Error("Not implemented");
}

/** Una fecha ISO de calendario como día/mes/año (ADR 0002). */
export function formatDate(isoDate: string): string {
  // Pendiente (RF-07)
  void isoDate;
  throw new Error("Not implemented");
}

/** El ciclo de cobro en español (RN-01). */
export function cycleLabel(cycle: BillingCycle): string {
  // Pendiente (RF-07)
  void cycle;
  throw new Error("Not implemented");
}

/** El estado en español (RN-06). */
export function statusLabel(status: SubscriptionStatus): string {
  // Pendiente (RF-07)
  void status;
  throw new Error("Not implemented");
}

/**
 * RF-06: el importe que escribió el usuario, en centavos. Acepta coma o punto decimal y
 * hasta dos decimales; cualquier otra cosa es null, para no adivinar.
 */
export function toCents(text: string): number | null {
  // Pendiente (RF-06)
  void text;
  throw new Error("Not implemented");
}
