/** Plan de la cuenta. Free limita las suscripciones activas; Pro no (RN-07). */
export type Plan = "free" | "pro";

/** RN-07: cuántas suscripciones activas permite el plan Free. */
export const FREE_PLAN_ACTIVE_LIMIT = 5;

/**
 * Lo que el plan puede impedir:
 * - `activate`: sumar una suscripción activa (crearla o reanudarla).
 * - `edit`: modificar una suscripción existente.
 * Borrar, pausar y cancelar nunca se limitan: bajan la cantidad de activas.
 */
export type PlanGuardedAction = "activate" | "edit";

export type PlanLimitError = "FREE_PLAN_LIMIT_REACHED" | "FREE_PLAN_READ_ONLY";

export type PlanLimitResult = { ok: true } | { ok: false; error: PlanLimitError };

/**
 * RN-07 / RN-10: decide si el plan permite la acción, según cuántas suscripciones
 * activas tiene hoy el usuario.
 */
export function checkPlanLimit(
  plan: Plan,
  activeCount: number,
  action: PlanGuardedAction,
): PlanLimitResult {
  // Pendiente (RF-12)
  void [plan, activeCount, action];
  throw new Error("Not implemented");
}
