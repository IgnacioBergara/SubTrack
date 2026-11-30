import type { Subscription, SubscriptionStatus } from "@/domain/subscription";

export type NewSubscription = Omit<Subscription, "id">;

/** Campos que el usuario puede editar (RF-08). El estado cambia por RF-09; el dueño, nunca. */
export type SubscriptionChanges = Pick<
  Subscription,
  "name" | "amountCents" | "currency" | "cycle" | "startDate"
>;

export interface SubscriptionFilter {
  /** Sin estado, devuelve todas. */
  status?: SubscriptionStatus;
}

/**
 * Persistencia de suscripciones. La implementación real usa Prisma; en tests, un doble en memoria.
 * Las operaciones sobre una suscripción concreta reciben siempre el userId: una ajena se
 * comporta igual que una inexistente (RN-08).
 */
export interface SubscriptionRepository {
  create(data: NewSubscription): Promise<Subscription>;
  /** Solo las del usuario indicado (RN-08), sin un orden garantizado. */
  findByUser(userId: string, filter?: SubscriptionFilter): Promise<Subscription[]>;
  /** null si no existe o es de otro usuario. */
  findOwned(userId: string, id: string): Promise<Subscription | null>;
  /** null si no existe o es de otro usuario; en ese caso no cambia nada. */
  updateOwned(
    userId: string,
    id: string,
    changes: SubscriptionChanges,
  ): Promise<Subscription | null>;
  /** RF-09: cambia estado y fecha del cambio. null si no existe o es de otro usuario. */
  updateStatusOwned(
    userId: string,
    id: string,
    status: SubscriptionStatus,
    changedAt: Date,
  ): Promise<Subscription | null>;
  /** false si no existe o es de otro usuario; en ese caso no borra nada. */
  deleteOwned(userId: string, id: string): Promise<boolean>;
}
