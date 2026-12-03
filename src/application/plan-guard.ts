import {
  type CategoryAccessResult,
  checkPlanLimit,
  type PlanGuardedAction,
  type PlanLimitResult,
} from "@/domain/plan-limit";
import type { SubscriptionRepository } from "./ports/subscription-repository";
import type { UserRepository } from "./ports/user-repository";

export interface PlanGuardDeps {
  users: UserRepository;
  subscriptions: SubscriptionRepository;
}

/**
 * RF-12: busca el plan del usuario y cuántas suscripciones activas tiene, y le pregunta
 * al dominio si permite la acción (RN-07, RN-10).
 */
export async function checkUserPlanLimit(
  { users, subscriptions }: PlanGuardDeps,
  userId: string,
  action: PlanGuardedAction,
): Promise<PlanLimitResult> {
  const [plan, active] = await Promise.all([
    users.findPlan(userId),
    subscriptions.findByUser(userId, { status: "active" }),
  ]);
  return checkPlanLimit(plan, active.length, action);
}

/** RF-12: busca el plan del usuario y le pregunta al dominio si incluye categorías. */
export async function checkUserCategoryAccess(
  users: UserRepository,
  userId: string,
): Promise<CategoryAccessResult> {
  // Pendiente (RF-12)
  void [users, userId];
  throw new Error("Not implemented");
}
