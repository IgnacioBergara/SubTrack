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
    // Pendiente (RF-14)
    void [users, userId];
    throw new Error("Not implemented");
  };
}

/** RN-09: cambia N, de 1 a 30 días. */
export function makeUpdateAlertSettings({ users }: AlertSettingsDeps) {
  return async function updateAlertSettings({
    userId,
    alertDaysBefore,
  }: UpdateAlertSettingsInput): Promise<UpdateAlertSettingsResult> {
    // Pendiente (RF-14)
    void [users, userId, alertDaysBefore];
    throw new Error("Not implemented");
  };
}
