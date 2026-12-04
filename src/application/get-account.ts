import type { AlertSettings } from "./alert-settings";
import type { UserRepository } from "./ports/user-repository";

/** Lo que muestra la pantalla de cuenta: el email y la configuración de avisos (RF-14). */
export interface AccountSummary extends AlertSettings {
  email: string;
}

export interface GetAccountDeps {
  users: UserRepository;
}

/** RF-14 / RF-16: los datos de la cuenta del usuario autenticado; null si ya no existe. */
export function makeGetAccount({ users }: GetAccountDeps) {
  return async function getAccount({ userId }: { userId: string }): Promise<AccountSummary | null> {
    void users;
    void userId;
    throw new Error("Not implemented");
  };
}
