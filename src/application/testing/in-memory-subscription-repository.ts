import type { Subscription, SubscriptionStatus } from "@/domain/subscription";
import type {
  NewSubscription,
  SubscriptionChanges,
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
      .filter((s) => filter.categoryId === undefined || s.categoryId === filter.categoryId)
      .map((s) => ({ ...s }));
  }

  async findOwned(userId: string, id: string): Promise<Subscription | null> {
    const subscription = this.subscriptions.get(id);
    return subscription?.userId === userId ? { ...subscription } : null;
  }

  async updateOwned(
    userId: string,
    id: string,
    changes: SubscriptionChanges,
  ): Promise<Subscription | null> {
    const current = await this.findOwned(userId, id);
    if (!current) return null;
    const updated = { ...current, ...changes };
    this.subscriptions.set(id, updated);
    return { ...updated };
  }

  async updateStatusOwned(
    userId: string,
    id: string,
    status: SubscriptionStatus,
    changedAt: Date,
  ): Promise<Subscription | null> {
    const current = await this.findOwned(userId, id);
    if (!current) return null;
    const updated = { ...current, status, statusChangedAt: changedAt };
    this.subscriptions.set(id, updated);
    return { ...updated };
  }

  async deleteOwned(userId: string, id: string): Promise<boolean> {
    if (!(await this.findOwned(userId, id))) return false;
    return this.subscriptions.delete(id);
  }

  /** Solo para aserciones en tests. */
  all(): Subscription[] {
    return [...this.subscriptions.values()];
  }
}
