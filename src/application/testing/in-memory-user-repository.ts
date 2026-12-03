import type { Plan } from "@/domain/plan-limit";
import type { User } from "@/domain/user";
import {
  EmailAlreadyTakenError,
  type NewUser,
  type PlanChangeOutcome,
  type UserRepository,
} from "../ports/user-repository";

/** Doble de UserRepository para tests: guarda en un Map y respeta el email único. */
export class InMemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, User>();
  /** Planes por id de usuario; los que no figuran son Free, como en la base. */
  private readonly plans = new Map<string, Plan>();
  /** Instante del último cambio de plan aplicado, como users.plan_changed_at. */
  private readonly planChangedAt = new Map<string, Date>();
  private nextId = 1;

  async findByEmail(email: string): Promise<User | null> {
    return [...this.users.values()].find((user) => user.email === email) ?? null;
  }

  async create(data: NewUser): Promise<User> {
    if (await this.findByEmail(data.email)) throw new EmailAlreadyTakenError(data.email);
    const user: User = { id: `user-${this.nextId++}`, ...data };
    this.users.set(user.id, user);
    return user;
  }

  async findPlan(userId: string): Promise<Plan> {
    return this.plans.get(userId) ?? "free";
  }

  async changePlanIfNewer(
    userId: string,
    plan: Plan,
    occurredAt: Date,
  ): Promise<PlanChangeOutcome> {
    if (!this.users.has(userId)) return "not_found";
    const last = this.planChangedAt.get(userId);
    if (last && last >= occurredAt) return "stale";
    this.plans.set(userId, plan);
    this.planChangedAt.set(userId, occurredAt);
    return "changed";
  }

  /** Solo para preparar tests: cambia el plan de un usuario. */
  setPlan(userId: string, plan: Plan): void {
    this.plans.set(userId, plan);
  }

  /** Solo para aserciones en tests. */
  all(): User[] {
    return [...this.users.values()];
  }
}
