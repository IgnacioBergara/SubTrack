import type { SubscriptionStatus } from "./subscription";

/** RF-09: acciones que cambian el estado de una suscripción. */
export const STATUS_ACTIONS = ["pause", "resume", "cancel"] as const;
export type StatusAction = (typeof STATUS_ACTIONS)[number];

export type StatusTransitionResult =
  | { ok: true; status: SubscriptionStatus }
  | { ok: false; error: "INVALID_TRANSITION" };

/** Narrowing de un string externo (body) a una acción conocida. */
export function isStatusAction(_value: string): _value is StatusAction {
  throw new Error("Not implemented");
}

/**
 * RF-09 / RN-06: estado que resulta de aplicar una acción.
 * Solo se pausa una activa, solo se reanuda una pausada, y cancelar es definitivo.
 */
export function applyStatusAction(
  _current: SubscriptionStatus,
  _action: StatusAction,
): StatusTransitionResult {
  throw new Error("Not implemented");
}
