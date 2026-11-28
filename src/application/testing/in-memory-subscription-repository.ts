import type { Subscription } from "@/domain/subscription";
import type { NewSubscription, SubscriptionRepository } from "../ports/subscription-repository";

/** Doble de SubscriptionRepository para tests, con ids predecibles ("sub-1", "sub-2"…). */
export class InMemorySubscriptionRepository implements SubscriptionRepository {
  private readonly subscriptions = new Map<string, Subscription>();
  private nextId = 1;

  async create(data: NewSubscription): Promise<Subscription> {
    const subscription: Subscription = { id: `sub-${this.nextId++}`, ...data };
    this.subscriptions.set(subscription.id, subscription);
    return { ...subscription };
  }

  /** Solo para aserciones en tests. */
  all(): Subscription[] {
    return [...this.subscriptions.values()];
  }
}
