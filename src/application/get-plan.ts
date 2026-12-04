import type { Plan } from "@/domain/plan-limit";
import type { UserRepository } from "./ports/user-repository";

/** RF-12: el plan del usuario y cuántas suscripciones activas permite (null = sin límite). */
export interface PlanSummary {
  plan: Plan;
  activeSubscriptionLimit: number | null;
}

export interface GetPlanDeps {
  users: UserRepository;
}

/** RF-12 / RF-13: el plan del usuario autenticado, para la pantalla de plan. */
export function makeGetPlan({ users }: GetPlanDeps) {
  return async function getPlan({ userId }: { userId: string }): Promise<PlanSummary> {
    // Pendiente (RF-13)
    void [users, userId];
    throw new Error("Not implemented");
  };
}
