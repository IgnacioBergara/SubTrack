import type { BillingCycle } from "./billing-cycle";

/** RN-06: solo las activas suman a los totales y generan avisos. */
export const SUBSCRIPTION_STATUSES = ["active", "paused", "cancelled"] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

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
}
