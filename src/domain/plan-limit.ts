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
  if (plan === "pro") return { ok: true };

  // Activar suma una más: con 5 activas ya no hay lugar.
  if (action === "activate" && activeCount >= FREE_PLAN_ACTIVE_LIMIT) {
    return { ok: false, error: "FREE_PLAN_LIMIT_REACHED" };
  }
  // Editar no suma: solo se bloquea si un downgrade dejó más activas que el límite.
  if (action === "edit" && activeCount > FREE_PLAN_ACTIVE_LIMIT) {
    return { ok: false, error: "FREE_PLAN_READ_ONLY" };
  }
  return { ok: true };
}

/** Las categorías son del plan Pro, junto con las suscripciones ilimitadas. */
export type CategoryAccessError = "CATEGORIES_REQUIRE_PRO";

export type CategoryAccessResult = { ok: true } | { ok: false; error: CategoryAccessError };

/**
 * RF-12: decide si el plan permite crear, renombrar y asignar categorías. Listarlas, borrarlas
 * y sacarle la categoría a una suscripción no pasan por acá: siguen disponibles en Free.
 */
export function checkCategoryAccess(plan: Plan): CategoryAccessResult {
  return plan === "pro" ? { ok: true } : { ok: false, error: "CATEGORIES_REQUIRE_PRO" };
}
