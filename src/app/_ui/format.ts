import type { BillingCycle } from "@/domain/billing-cycle";
import type { SubscriptionStatus } from "@/domain/subscription";

/** Un importe en centavos con su moneda, con coma decimal (ADR 0003). Igual que en los mails. */
export function formatMoney(cents: number, currency: string): string {
  const units = Math.floor(cents / 100);
  const decimals = String(cents % 100).padStart(2, "0");
  return `${units},${decimals} ${currency}`;
}

/** Una fecha ISO de calendario como día/mes/año (ADR 0002). */
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}

const CYCLE_LABELS: Record<BillingCycle, string> = {
  weekly: "Semanal",
  monthly: "Mensual",
  quarterly: "Trimestral",
  yearly: "Anual",
};

/** El ciclo de cobro en español (RN-01). */
export function cycleLabel(cycle: BillingCycle): string {
  return CYCLE_LABELS[cycle];
}

const STATUS_LABELS: Record<SubscriptionStatus, string> = {
  active: "Activa",
  paused: "Pausada",
  cancelled: "Cancelada",
};

/** El estado en español (RN-06). */
export function statusLabel(status: SubscriptionStatus): string {
  return STATUS_LABELS[status];
}

/** RF-08: el importe en centavos como lo escribe el usuario, para precargar la edición. */
export function amountInputValue(cents: number): string {
  // Pendiente (RF-08)
  void cents;
  throw new Error("Not implemented");
}

/** Unidades y hasta dos decimales, con coma o punto. Sin signo ni separador de miles. */
const AMOUNT_PATTERN = /^(\d+)(?:[.,](\d{1,2}))?$/;

/**
 * RF-06: el importe que escribió el usuario, en centavos. Acepta coma o punto decimal y
 * hasta dos decimales; cualquier otra cosa es null, para no adivinar.
 */
export function toCents(text: string): number | null {
  const match = AMOUNT_PATTERN.exec(text.trim());
  if (!match) return null;

  const [, units = "", decimals = ""] = match;
  return Number(units) * 100 + Number(decimals.padEnd(2, "0"));
}
