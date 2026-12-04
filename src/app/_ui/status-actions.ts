import type { SubscriptionStatus } from "@/domain/subscription";
import type { StatusAction } from "@/domain/subscription-status";

/** RF-09: las acciones que el dominio permite desde un estado, en orden fijo. */
export function statusActionsFor(status: SubscriptionStatus): StatusAction[] {
  // Pendiente (RF-09)
  void status;
  throw new Error("Not implemented");
}

/** El botón de cada acción, en español. */
export function statusActionLabel(action: StatusAction): string {
  // Pendiente (RF-09)
  void action;
  throw new Error("Not implemented");
}
