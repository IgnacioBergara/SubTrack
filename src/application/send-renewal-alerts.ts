import type { Clock } from "./ports/clock";
import type { EmailSender } from "./ports/email-sender";
import type { RenewalAlertRepository } from "./ports/renewal-alert-repository";
import type { SubscriptionRepository } from "./ports/subscription-repository";
import type { UserRepository } from "./ports/user-repository";

/** sent: avisos enviados en esta corrida · failed: envíos que fallaron y se reintentan. */
export interface SendRenewalAlertsResult {
  sent: number;
  failed: number;
}

export interface SendRenewalAlertsDeps {
  users: UserRepository;
  subscriptions: SubscriptionRepository;
  alerts: RenewalAlertRepository;
  email: EmailSender;
  clock: Clock;
}

/**
 * RF-14: avisa por email a cada usuario Pro de las suscripciones activas que renuevan dentro
 * de su N (RN-09). Cada aviso se reserva antes de enviarlo, así correr el proceso dos veces
 * no duplica nada; si el envío falla, la reserva se libera para reintentarlo.
 */
export function makeSendRenewalAlerts(deps: SendRenewalAlertsDeps) {
  return async function sendRenewalAlerts(): Promise<SendRenewalAlertsResult> {
    // Pendiente (RF-14)
    void deps;
    throw new Error("Not implemented");
  };
}
