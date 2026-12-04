import type { Plan } from "@/domain/plan-limit";
import { validateAlertDaysBefore } from "@/domain/renewal-alert";
import type { UserRepository } from "./ports/user-repository";

/**
 * RF-14: la configuración de avisos del usuario. `alertsEnabled` dice si hoy le llegan
 * (solo en Pro); N se puede ajustar en cualquier plan y se aplica al pasar a Pro.
 */
export interface AlertSettings {
  alertDaysBefore: number;
  alertsEnabled: boolean;
}

export interface AlertSettingsDeps {
  users: UserRepository;
}

export interface UpdateAlertSettingsInput {
  /** Usuario autenticado; viene de la sesión. */
  userId: string;
  alertDaysBefore: number;
}

export type UpdateAlertSettingsResult =
  | { ok: true; settings: AlertSettings }
  | { ok: false; error: "ALERT_DAYS_INVALID" };

/** RF-14: la configuración de avisos del usuario autenticado. */
export function makeGetAlertSettings({ users }: AlertSettingsDeps) {
  return async function getAlertSettings({ userId }: { userId: string }): Promise<AlertSettings> {
    return toAlertSettings(await users.findAlertSettings(userId));
  };
}

/** RN-09: cambia N, de 1 a 30 días. */
export function makeUpdateAlertSettings({ users }: AlertSettingsDeps) {
  return async function updateAlertSettings({
    userId,
    alertDaysBefore,
  }: UpdateAlertSettingsInput): Promise<UpdateAlertSettingsResult> {
    const validation = validateAlertDaysBefore(alertDaysBefore);
    if (!validation.ok) return validation;

    await users.updateAlertDaysBefore(userId, validation.days);
    return { ok: true, settings: toAlertSettings(await users.findAlertSettings(userId)) };
  };
}

/** El plan decide si los avisos llegan; N se guarda igual en cualquier plan. */
export function toAlertSettings(stored: { plan: Plan; alertDaysBefore: number }): AlertSettings {
  return { alertDaysBefore: stored.alertDaysBefore, alertsEnabled: stored.plan === "pro" };
}
