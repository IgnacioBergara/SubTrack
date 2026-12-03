import { beforeEach, describe, expect, it } from "vitest";
import { makeHandleBillingWebhook } from "./handle-billing-webhook";
import type { BillingEvent } from "./ports/payment-gateway";
import { FakePaymentGateway } from "./testing/fake-payment-gateway";
import { InMemoryUserRepository } from "./testing/in-memory-user-repository";

const VALID = FakePaymentGateway.VALID_SIGNATURE;
const EARLIER = new Date("2026-12-01T10:00:00.000Z");
const LATER = new Date("2026-12-01T11:00:00.000Z");

describe("handleBillingWebhook (RF-13)", () => {
  let users: InMemoryUserRepository;
  let handleBillingWebhook: ReturnType<typeof makeHandleBillingWebhook>;
  let anaId: string;

  /** Payload que entiende el doble: el BillingEvent en JSON, o null. */
  function payload(event: BillingEvent | null): string {
    return JSON.stringify(event);
  }

  function activated(occurredAt = EARLIER, userId = anaId): string {
    return payload({ type: "pro_activated", userId, occurredAt, gatewaySubscriptionId: "sub_1" });
  }

  beforeEach(async () => {
    users = new InMemoryUserRepository();
    handleBillingWebhook = makeHandleBillingWebhook({ payments: new FakePaymentGateway(), users });
    anaId = (await users.create({ email: "ana@example.com", passwordHash: "h" })).id;
  });

  it("activates Pro from a valid webhook", async () => {
    expect(await handleBillingWebhook({ payload: activated(), signature: VALID })).toEqual({
      ok: true,
      outcome: "applied",
    });
    expect(await users.findPlan(anaId)).toBe("pro");
  });

  it("deactivates Pro from a valid webhook", async () => {
    await handleBillingWebhook({ payload: activated(), signature: VALID });

    const deactivated = payload({ type: "pro_deactivated", userId: anaId, occurredAt: LATER });

    expect(await handleBillingWebhook({ payload: deactivated, signature: VALID })).toEqual({
      ok: true,
      outcome: "applied",
    });
    expect(await users.findPlan(anaId)).toBe("free");
  });

  it("ignores the same webhook delivered twice (idempotent)", async () => {
    await handleBillingWebhook({ payload: activated(), signature: VALID });

    expect(await handleBillingWebhook({ payload: activated(), signature: VALID })).toEqual({
      ok: true,
      outcome: "ignored",
    });
    expect(await users.findPlan(anaId)).toBe("pro");
  });

  it("ignores an authentic event that SubTrack does not use", async () => {
    expect(await handleBillingWebhook({ payload: payload(null), signature: VALID })).toEqual({
      ok: true,
      outcome: "ignored",
    });
    expect(await users.findPlan(anaId)).toBe("free");
  });

  it("ignores an event for a user that no longer exists", async () => {
    const forGhost = activated(EARLIER, "user-404");

    expect(await handleBillingWebhook({ payload: forGhost, signature: VALID })).toEqual({
      ok: true,
      outcome: "ignored",
    });
  });

  it("rejects an invalid signature and changes nothing", async () => {
    expect(await handleBillingWebhook({ payload: activated(), signature: "forged" })).toEqual({
      ok: false,
      error: "INVALID_SIGNATURE",
    });
    expect(await users.findPlan(anaId)).toBe("free");
  });
});
