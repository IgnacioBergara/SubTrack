import type { PasswordHasher } from "./ports/password-hasher";
import type { PaymentGateway } from "./ports/payment-gateway";
import type { UserRepository } from "./ports/user-repository";

export interface DeleteAccountInput {
  /** Usuario autenticado; viene de la sesión. */
  userId: string;
  /** RF-16: la contraseña actual confirma que quien borra es el dueño de la cuenta. */
  password: string;
}

export type DeleteAccountResult = { ok: true } | { ok: false; error: "INVALID_PASSWORD" };

export interface DeleteAccountDeps {
  users: UserRepository;
  hasher: PasswordHasher;
  payments: PaymentGateway;
}

/**
 * RF-16: borra la cuenta del usuario con todos sus datos. Si es Pro, primero cancela su
 * suscripción en la pasarela, para que no se le siga cobrando.
 */
export function makeDeleteAccount({ users, hasher, payments }: DeleteAccountDeps) {
  return async function deleteAccount({
    userId,
    password,
  }: DeleteAccountInput): Promise<DeleteAccountResult> {
    // Si la cuenta ya no existe, verify igual gasta su tiempo y devuelve false.
    const user = await users.findById(userId);
    if (!(await hasher.verify(password, user?.passwordHash ?? null))) {
      return { ok: false, error: "INVALID_PASSWORD" };
    }

    // Primero se cancela: si la pasarela falla, la cuenta queda y se puede reintentar.
    // Al revés, quedaría una suscripción cobrando sin cuenta a la que avisarle.
    const gatewaySubscriptionId = await users.findGatewaySubscriptionId(userId);
    if (gatewaySubscriptionId) await payments.cancelSubscription(gatewaySubscriptionId);

    await users.delete(userId);
    return { ok: true };
  };
}
