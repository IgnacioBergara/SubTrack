import type { BillingCycle } from "@/domain/billing-cycle";
import { monthlyEquivalentCents } from "@/domain/monthly-cost";
import { nextRenewal } from "@/domain/next-renewal";
import type { Subscription, SubscriptionStatus } from "@/domain/subscription";

/** Lo que ve el usuario: la suscripción sin su dueño y con los cálculos del dominio. */
export interface SubscriptionView {
  id: string;
  name: string;
  amountCents: number;
  currency: string;
  cycle: BillingCycle;
  startDate: string;
  status: SubscriptionStatus;
  /** RF-09: instante ISO del último cambio de estado. */
  statusChangedAt: string;
  /** RF-10: id de su categoría, o null. */
  categoryId: string | null;
  /** RN-02 / RN-03, calculada con el "hoy" del Clock. null si no está activa (RN-06). */
  nextRenewal: string | null;
  /** RN-04. 0 si no está activa (RN-06). */
  monthlyCostCents: number;
}

/** Arma la vista de una suscripción para la fecha `today` (ISO `YYYY-MM-DD`). */
export function toSubscriptionView(subscription: Subscription, today: string): SubscriptionView {
  // Campos listados uno por uno: si Subscription suma algo interno, no se filtra solo.
  const { id, name, amountCents, currency, cycle, startDate, status } = subscription;
  return {
    id,
    name,
    amountCents,
    currency,
    cycle,
    startDate,
    status,
    statusChangedAt: subscription.statusChangedAt.toISOString(),
    categoryId: null, // Pendiente (RF-10): exponer la categoría.
    // RN-06: una pausada o cancelada no se renueva ni suma a los totales.
    nextRenewal: status === "active" ? nextRenewal(startDate, cycle, today) : null,
    monthlyCostCents: status === "active" ? monthlyEquivalentCents(amountCents, cycle) : 0,
  };
}
