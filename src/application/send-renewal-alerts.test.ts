import { beforeEach, describe, expect, it } from "vitest";
import type { NewSubscription } from "./ports/subscription-repository";
import { makeSendRenewalAlerts } from "./send-renewal-alerts";
import { FakeEmailSender } from "./testing/fake-email-sender";
import { FixedClock } from "./testing/fixed-clock";
import { InMemoryRenewalAlertRepository } from "./testing/in-memory-renewal-alert-repository";
import { InMemorySubscriptionRepository } from "./testing/in-memory-subscription-repository";
import { InMemoryUserRepository } from "./testing/in-memory-user-repository";

/** "Hoy" es 2026-12-03: Netflix renueva el 5 (faltan 2 días) y Spotify el 20. */
const NOW = "2026-12-03T09:00:00.000Z";

describe("sendRenewalAlerts (RF-14)", () => {
  let users: InMemoryUserRepository;
  let subscriptions: InMemorySubscriptionRepository;
  let alerts: InMemoryRenewalAlertRepository;
  let email: FakeEmailSender;
  let clock: FixedClock;
  let sendRenewalAlerts: ReturnType<typeof makeSendRenewalAlerts>;
  let anaId: string;
  let beaId: string;

  function subscription(overrides: Partial<NewSubscription> = {}): NewSubscription {
    return {
      userId: anaId,
      name: "Netflix",
      amountCents: 1_099,
      currency: "USD",
      cycle: "monthly",
      startDate: "2026-01-05",
      status: "active",
      statusChangedAt: new Date("2026-01-05T00:00:00.000Z"),
      categoryId: null,
      ...overrides,
    };
  }

  beforeEach(async () => {
    users = new InMemoryUserRepository();
    subscriptions = new InMemorySubscriptionRepository();
    alerts = new InMemoryRenewalAlertRepository();
    email = new FakeEmailSender();
    clock = new FixedClock(NOW);
    sendRenewalAlerts = makeSendRenewalAlerts({ users, subscriptions, alerts, email, clock });

    anaId = (await users.create({ email: "ana@example.com", passwordHash: "h" })).id;
    beaId = (await users.create({ email: "bea@example.com", passwordHash: "h" })).id;
    // Los avisos por email son del plan Pro.
    users.setPlan(anaId, "pro");
  });

  describe("due renewals (RN-09)", () => {
    beforeEach(async () => {
      await subscriptions.create(subscription());
      await subscriptions.create(subscription({ name: "Spotify", startDate: "2026-01-20" }));
    });

    it("sends one email per active subscription renewing within N days", async () => {
      expect(await sendRenewalAlerts()).toEqual({ sent: 1, failed: 0 });
      expect(email.sent.map((sent) => sent.subject)).toEqual(["Netflix se renueva el 2026-12-05"]);
    });

    it("tells the user what renews, when and for how much", async () => {
      await sendRenewalAlerts();

      expect(email.sent).toEqual([
        {
          to: "ana@example.com",
          subject: "Netflix se renueva el 2026-12-05",
          text:
            "Tu suscripción a Netflix se renueva el 2026-12-05 por 10,99 USD.\n\n" +
            "Si no la querés renovar, pausala o cancelala en SubTrack antes de esa fecha.",
        },
      ]);
    });

    it("records the alert for that subscription and renewal date", async () => {
      await sendRenewalAlerts();

      expect(alerts.all()).toEqual([{ subscriptionId: "sub-1", renewalDate: "2026-12-05" }]);
    });

    it("does not send it again when the process runs twice the same day", async () => {
      await sendRenewalAlerts();

      expect(await sendRenewalAlerts()).toEqual({ sent: 0, failed: 0 });
      expect(email.sent).toHaveLength(1);
    });

    it("does not send it again on the following days before the renewal", async () => {
      await sendRenewalAlerts();
      clock.advanceDays(1);

      expect(await sendRenewalAlerts()).toEqual({ sent: 0, failed: 0 });
    });

    it("sends a new one for the next renewal", async () => {
      await sendRenewalAlerts();
      clock.advanceDays(31);

      await sendRenewalAlerts();

      expect(email.sent.map((sent) => sent.subject)).toEqual([
        "Netflix se renueva el 2026-12-05",
        "Netflix se renueva el 2027-01-05",
      ]);
    });

    it("uses each user's N", async () => {
      users.setAlertDaysBefore(anaId, 1);
      expect(await sendRenewalAlerts()).toEqual({ sent: 0, failed: 0 });

      users.setAlertDaysBefore(anaId, 20);
      expect(await sendRenewalAlerts()).toEqual({ sent: 2, failed: 0 });
    });
  });

  it.each(["paused", "cancelled"] as const)(
    "never alerts about a %s subscription (RN-06)",
    async (status) => {
      await subscriptions.create(subscription({ status }));

      expect(await sendRenewalAlerts()).toEqual({ sent: 0, failed: 0 });
      expect(alerts.all()).toEqual([]);
    },
  );

  it("never alerts a Free user", async () => {
    await subscriptions.create(subscription({ userId: beaId }));

    expect(await sendRenewalAlerts()).toEqual({ sent: 0, failed: 0 });
  });

  it("alerts every Pro user about their own subscriptions only", async () => {
    users.setPlan(beaId, "pro");
    await subscriptions.create(subscription());
    await subscriptions.create(subscription({ userId: beaId, name: "Gym" }));

    await sendRenewalAlerts();

    expect(email.sent.map(({ to, subject }) => ({ to, subject }))).toEqual([
      { to: "ana@example.com", subject: "Netflix se renueva el 2026-12-05" },
      { to: "bea@example.com", subject: "Gym se renueva el 2026-12-05" },
    ]);
  });

  describe("failed emails", () => {
    beforeEach(async () => {
      await subscriptions.create(subscription());
    });

    it("releases the alert so the next run retries it", async () => {
      email.failWhen = () => true;

      expect(await sendRenewalAlerts()).toEqual({ sent: 0, failed: 1 });
      expect(alerts.all()).toEqual([]);

      email.failWhen = null;
      expect(await sendRenewalAlerts()).toEqual({ sent: 1, failed: 0 });
    });

    it("keeps sending the other alerts", async () => {
      await subscriptions.create(subscription({ name: "Gym" }));
      email.failWhen = (sent) => sent.subject.startsWith("Netflix");

      expect(await sendRenewalAlerts()).toEqual({ sent: 1, failed: 1 });
      expect(email.sent.map((sent) => sent.subject)).toEqual(["Gym se renueva el 2026-12-05"]);
    });

    it("lets a storage error propagate", async () => {
      alerts.claim = async () => {
        throw new Error("database unavailable");
      };

      await expect(sendRenewalAlerts()).rejects.toThrow("database unavailable");
    });
  });

  it("formats amounts with a decimal comma and two decimals", async () => {
    await subscriptions.create(subscription({ amountCents: 123_405, currency: "UYU" }));

    await sendRenewalAlerts();

    expect(email.sent[0]?.text).toContain("por 1234,05 UYU.");
  });
});
