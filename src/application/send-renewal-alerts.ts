import { toIsoDate } from "@/domain/calendar-date";
import { nextRenewal } from "@/domain/next-renewal";
import { isRenewalAlertDue } from "@/domain/renewal-alert";
import type { Subscription } from "@/domain/subscription";
import type { Clock } from "./ports/clock";
import type { Email, EmailSender } from "./ports/email-sender";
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
export function makeSendRenewalAlerts({
  users,
  subscriptions,
  alerts,
  email,
  clock,
}: SendRenewalAlertsDeps) {
  return async function sendRenewalAlerts(): Promise<SendRenewalAlertsResult> {
    const now = clock.now();
    const today = toIsoDate(now);
    const result = { sent: 0, failed: 0 };

    for (const recipient of await users.findAlertRecipients()) {
      // RN-06: solo las activas generan avisos.
      const active = await subscriptions.findByUser(recipient.userId, { status: "active" });

      for (const subscription of active) {
        const renewalDate = nextRenewal(subscription.startDate, subscription.cycle, today);
        if (!isRenewalAlertDue(renewalDate, today, recipient.alertDaysBefore)) continue;

        // Reservar primero: otra corrida (o un aviso ya enviado) gana y esta no manda nada.
        const key = { subscriptionId: subscription.id, renewalDate };
        if (!(await alerts.claim(key, now))) continue;

        try {
          await email.send(renewalAlertEmail(recipient.email, subscription, renewalDate));
          result.sent += 1;
        } catch {
          // Sin liberar, este aviso no se reintentaría nunca. Los demás siguen igual.
          await alerts.release(key);
          result.failed += 1;
        }
      }
    }

    return result;
  };
}

function renewalAlertEmail(to: string, subscription: Subscription, renewalDate: string): Email {
  const { name, amountCents, currency } = subscription;
  return {
    to,
    subject: `${name} se renueva el ${renewalDate}`,
    text:
      `Tu suscripción a ${name} se renueva el ${renewalDate} por ` +
      `${formatAmount(amountCents)} ${currency}.\n\n` +
      "Si no la querés renovar, pausala o cancelala en SubTrack antes de esa fecha.",
  };
}

/** 123405 → "1234,05": coma decimal y siempre dos decimales, sin separador de miles. */
function formatAmount(cents: number): string {
  const units = Math.floor(cents / 100);
  const decimals = String(cents % 100).padStart(2, "0");
  return `${units},${decimals}`;
}
