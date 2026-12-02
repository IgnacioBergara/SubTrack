import { FREE_PLAN_ACTIVE_LIMIT, type PlanLimitError } from "@/domain/plan-limit";

/** RF-12: el mensaje de upgrade que la UI puede mostrar tal cual. */
const UPGRADE_MESSAGES: Record<PlanLimitError, string> = {
  FREE_PLAN_LIMIT_REACHED:
    `El plan Free permite hasta ${FREE_PLAN_ACTIVE_LIMIT} suscripciones activas. ` +
    "Pasate a Pro para tener suscripciones ilimitadas.",
  FREE_PLAN_READ_ONLY:
    `Tenés más de ${FREE_PLAN_ACTIVE_LIMIT} suscripciones activas en el plan Free, ` +
    "así que quedaron en solo lectura. Pausá, cancelá o borrá alguna, " +
    "o pasate a Pro para volver a editarlas.",
};

/**
 * 403 { errors: [code], upgrade: { plan: "pro", message } }: la cuenta está autenticada,
 * pero su plan no permite la acción (RN-07, RN-10).
 */
export function planLimitResponse(error: PlanLimitError): Response {
  return Response.json(
    { errors: [error], upgrade: { plan: "pro", message: UPGRADE_MESSAGES[error] } },
    { status: 403 },
  );
}
