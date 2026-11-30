import type { BillingCycle } from "./billing-cycle";

/** RN-06: solo las activas suman a los totales y generan avisos. */
export const SUBSCRIPTION_STATUSES = ["active", "paused", "cancelled"] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

/** Narrowing de un string externo (query string, body) a un estado conocido. */
export function isSubscriptionStatus(value: string): value is SubscriptionStatus {
  return (SUBSCRIPTION_STATUSES as readonly string[]).includes(value);
}

/** Una suscripción guardada, siempre de un único usuario (RN-08). */
export interface Subscription {
  id: string;
  userId: string;
  name: string;
  amountCents: number;
  currency: string;
  cycle: BillingCycle;
  /** Fecha ISO `YYYY-MM-DD` del primer cobro. */
  startDate: string;
  status: SubscriptionStatus;
  /** RF-09: instante del último cambio de estado; al crearla, el de la creación. */
  statusChangedAt: Date;
  /** RF-10: categoría propia del mismo usuario, o null si no tiene. */
  categoryId: string | null;
}
