import type { Subscription } from "@/domain/subscription";

export type NewSubscription = Omit<Subscription, "id">;

/** Persistencia de suscripciones. La implementación real usa Prisma; en tests, un doble en memoria. */
export interface SubscriptionRepository {
  create(data: NewSubscription): Promise<Subscription>;
}
