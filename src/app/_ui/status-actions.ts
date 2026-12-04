import type { SubscriptionStatus } from "@/domain/subscription";
import { applyStatusAction, STATUS_ACTIONS, type StatusAction } from "@/domain/subscription-status";

/** RF-09: las acciones que el dominio permite desde un estado, en orden fijo. */
export function statusActionsFor(status: SubscriptionStatus): StatusAction[] {
  // Las reglas viven en el dominio (RN-06): la interfaz solo pregunta cuáles valen.
  return STATUS_ACTIONS.filter((action) => applyStatusAction(status, action).ok);
}

const ACTION_LABELS: Record<StatusAction, string> = {
  pause: "Pausar",
  resume: "Reanudar",
  cancel: "Cancelar",
};

/** El botón de cada acción, en español. */
export function statusActionLabel(action: StatusAction): string {
  return ACTION_LABELS[action];
}
