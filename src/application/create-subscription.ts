import type { BillingCycle } from "@/domain/billing-cycle";
import type { SubscriptionStatus } from "@/domain/subscription";
import type { SubscriptionValidationError } from "@/domain/subscription-validation";
import type { Clock } from "./ports/clock";
import type { SubscriptionRepository } from "./ports/subscription-repository";

export interface CreateSubscriptionInput {
  /** Usuario autenticado; viene de la sesión, nunca del body. */
  userId: string;
  name: string;
  amountCents: number;
  cycle: string;
  startDate: string;
  currency: string;
}

/** Lo que ve el usuario: la suscripción sin su dueño y con los cálculos del dominio. */
export interface SubscriptionView {
  id: string;
  name: string;
  amountCents: number;
  currency: string;
  cycle: BillingCycle;
  startDate: string;
  status: SubscriptionStatus;
  /** RN-02 / RN-03, calculada con el "hoy" del Clock. */
  nextRenewal: string;
  /** RN-04. */
  monthlyCostCents: number;
}

export type CreateSubscriptionResult =
  | { ok: true; subscription: SubscriptionView }
  | { ok: false; errors: SubscriptionValidationError[] };

export interface CreateSubscriptionDeps {
  subscriptions: SubscriptionRepository;
  clock: Clock;
}

/** RF-06: crea una suscripción del usuario autenticado y devuelve su próxima renovación. */
export function makeCreateSubscription(_deps: CreateSubscriptionDeps) {
  return async function createSubscription(
    _input: CreateSubscriptionInput,
  ): Promise<CreateSubscriptionResult> {
    throw new Error("Not implemented");
  };
}
