import type { Plan } from "@/domain/plan-limit";
import { DEFAULT_ALERT_DAYS_BEFORE } from "@/domain/renewal-alert";
import type { User } from "@/domain/user";
import {
  type AlertRecipient,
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
  /** RF-16: suscripción en la pasarela, como users.gateway_subscription_id. */
  private readonly gatewaySubscriptions = new Map<string, string | null>();
  /** RN-09: N de cada usuario; los que no figuran usan el valor por defecto, como en la base. */
  private readonly alertDaysBefore = new Map<string, number>();
  private nextId = 1;

  async findByEmail(email: string): Promise<User | null> {
    return [...this.users.values()].find((user) => user.email === email) ?? null;
  }

  async findById(userId: string): Promise<User | null> {
    return this.users.get(userId) ?? null;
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
    gatewaySubscriptionId: string | null,
  ): Promise<PlanChangeOutcome> {
    if (!this.users.has(userId)) return "not_found";
    const last = this.planChangedAt.get(userId);
    if (last && last >= occurredAt) return "stale";
    this.plans.set(userId, plan);
    this.planChangedAt.set(userId, occurredAt);
    this.gatewaySubscriptions.set(userId, gatewaySubscriptionId);
    return "changed";
  }

  async findGatewaySubscriptionId(userId: string): Promise<string | null> {
    return this.gatewaySubscriptions.get(userId) ?? null;
  }

  async findAlertRecipients(): Promise<AlertRecipient[]> {
    return this.all()
      .filter((user) => this.plans.get(user.id) === "pro")
      .map((user) => ({
        userId: user.id,
        email: user.email,
        alertDaysBefore: this.alertDaysBefore.get(user.id) ?? DEFAULT_ALERT_DAYS_BEFORE,
      }));
  }

  async findAlertSettings(userId: string): Promise<{ plan: Plan; alertDaysBefore: number }> {
    return {
      plan: await this.findPlan(userId),
      alertDaysBefore: this.alertDaysBefore.get(userId) ?? DEFAULT_ALERT_DAYS_BEFORE,
    };
  }

  async updateAlertDaysBefore(userId: string, days: number): Promise<void> {
    this.alertDaysBefore.set(userId, days);
  }

  async delete(userId: string): Promise<void> {
    // Lo demás del usuario vive en otros dobles; el borrado en cascada se prueba contra la base.
    this.users.delete(userId);
    this.plans.delete(userId);
    this.planChangedAt.delete(userId);
    this.gatewaySubscriptions.delete(userId);
    this.alertDaysBefore.delete(userId);
  }

  /** Solo para preparar tests: cambia el N de un usuario. */
  setAlertDaysBefore(userId: string, days: number): void {
    this.alertDaysBefore.set(userId, days);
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
