import { daysBetween } from "./calendar-date";

/** RN-09: cuántos días antes de la renovación se avisa, si el usuario no elige otro valor. */
export const DEFAULT_ALERT_DAYS_BEFORE = 3;
export const MIN_ALERT_DAYS_BEFORE = 1;
export const MAX_ALERT_DAYS_BEFORE = 30;

export type AlertDaysResult =
  | { ok: true; days: number }
  | { ok: false; error: "ALERT_DAYS_INVALID" };

/**
 * RN-09: el aviso corresponde cuando faltan `daysBefore` días o menos para la renovación.
 * `nextRenewal` es siempre posterior a `today`; sin renovación (pausada o cancelada) no
 * hay aviso (RN-06).
 */
export function isRenewalAlertDue(
  nextRenewal: string | null,
  today: string,
  daysBefore: number,
): boolean {
  if (nextRenewal === null) return false;
  return daysBetween(today, nextRenewal) <= daysBefore;
}

/** RN-09: un número entero de días entre MIN y MAX. */
export function validateAlertDaysBefore(days: number): AlertDaysResult {
  // Number.isInteger descarta fracciones, NaN e Infinity de una vez.
  const valid =
    Number.isInteger(days) && days >= MIN_ALERT_DAYS_BEFORE && days <= MAX_ALERT_DAYS_BEFORE;
  return valid ? { ok: true, days } : { ok: false, error: "ALERT_DAYS_INVALID" };
}
