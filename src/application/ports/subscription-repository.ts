import type { Subscription, SubscriptionStatus } from "@/domain/subscription";

export type NewSubscription = Omit<Subscription, "id">;

export interface SubscriptionFilter {
  /** Sin estado, devuelve todas. */
  status?: SubscriptionStatus;
}

/** Persistencia de suscripciones. La implementación real usa Prisma; en tests, un doble en memoria. */
export interface SubscriptionRepository {
  create(data: NewSubscription): Promise<Subscription>;
  /** Solo las del usuario indicado (RN-08), sin un orden garantizado. */
  findByUser(userId: string, filter?: SubscriptionFilter): Promise<Subscription[]>;
}
