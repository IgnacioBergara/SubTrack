import type { Subscription } from "@/domain/subscription";
import type {
  NewSubscription,
  SubscriptionFilter,
  SubscriptionRepository,
} from "../ports/subscription-repository";

/** Doble de SubscriptionRepository para tests, con ids predecibles ("sub-1", "sub-2"…). */
export class InMemorySubscriptionRepository implements SubscriptionRepository {
  private readonly subscriptions = new Map<string, Subscription>();
  private nextId = 1;

  async create(data: NewSubscription): Promise<Subscription> {
    const subscription: Subscription = { id: `sub-${this.nextId++}`, ...data };
    this.subscriptions.set(subscription.id, subscription);
    return { ...subscription };
  }

  async findByUser(userId: string, filter: SubscriptionFilter = {}): Promise<Subscription[]> {
    return this.all()
      .filter((s) => s.userId === userId)
      .filter((s) => filter.status === undefined || s.status === filter.status)
      .map((s) => ({ ...s }));
  }

  /** Solo para aserciones en tests. */
  all(): Subscription[] {
    return [...this.subscriptions.values()];
  }
}
