import type { SubscriptionStatus } from "./subscription";

/** RF-09: acciones que cambian el estado de una suscripción. */
export const STATUS_ACTIONS = ["pause", "resume", "cancel"] as const;
export type StatusAction = (typeof STATUS_ACTIONS)[number];

export type StatusTransitionResult =
  | { ok: true; status: SubscriptionStatus }
  | { ok: false; error: "INVALID_TRANSITION" };

/** Narrowing de un string externo (body) a una acción conocida. */
export function isStatusAction(value: string): value is StatusAction {
  return (STATUS_ACTIONS as readonly string[]).includes(value);
}

/**
 * Tabla de transiciones: estado de destino de cada acción según el estado actual.
 * Una acción ausente no está permitida desde ese estado.
 */
const TRANSITIONS: Record<SubscriptionStatus, Partial<Record<StatusAction, SubscriptionStatus>>> = {
  active: { pause: "paused", cancel: "cancelled" },
  paused: { resume: "active", cancel: "cancelled" },
  cancelled: {},
};

/**
 * RF-09 / RN-06: estado que resulta de aplicar una acción.
 * Solo se pausa una activa, solo se reanuda una pausada, y cancelar es definitivo.
 */
export function applyStatusAction(
  current: SubscriptionStatus,
  action: StatusAction,
): StatusTransitionResult {
  const status = TRANSITIONS[current][action];
  return status ? { ok: true, status } : { ok: false, error: "INVALID_TRANSITION" };
}
