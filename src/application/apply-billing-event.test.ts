import { beforeEach, describe, expect, it } from "vitest";
import { type BillingEvent, makeApplyBillingEvent } from "./apply-billing-event";
import { InMemoryUserRepository } from "./testing/in-memory-user-repository";

const EARLIER = new Date("2026-12-01T10:00:00.000Z");
const LATER = new Date("2026-12-01T11:00:00.000Z");

describe("applyBillingEvent (RF-13)", () => {
  let users: InMemoryUserRepository;
  let applyBillingEvent: ReturnType<typeof makeApplyBillingEvent>;
  let anaId: string;

  function activated(
    occurredAt: Date,
    userId = anaId,
    gatewaySubscriptionId = "sub_1",
  ): BillingEvent {
    return { type: "pro_activated", userId, occurredAt, gatewaySubscriptionId };
  }

  function deactivated(occurredAt: Date, userId = anaId): BillingEvent {
    return { type: "pro_deactivated", userId, occurredAt };
  }

  beforeEach(async () => {
    users = new InMemoryUserRepository();
    applyBillingEvent = makeApplyBillingEvent({ users });
    anaId = (await users.create({ email: "ana@example.com", passwordHash: "h" })).id;
  });

  it("activates Pro", async () => {
    expect(await applyBillingEvent(activated(EARLIER))).toEqual({
      ok: true,
      outcome: "applied",
    });
    expect(await users.findPlan(anaId)).toBe("pro");
  });

  it("deactivates Pro, back to Free", async () => {
    await applyBillingEvent(activated(EARLIER));

    expect(await applyBillingEvent(deactivated(LATER))).toEqual({
      ok: true,
      outcome: "applied",
    });
    expect(await users.findPlan(anaId)).toBe("free");
  });

  it("ignores the same event delivered twice (idempotent)", async () => {
    await applyBillingEvent(activated(EARLIER));

    expect(await applyBillingEvent(activated(EARLIER))).toEqual({
      ok: true,
      outcome: "ignored",
    });
    expect(await users.findPlan(anaId)).toBe("pro");
  });

  it("ignores an older event that arrives after a newer one", async () => {
    await applyBillingEvent(deactivated(LATER));

    expect(await applyBillingEvent(activated(EARLIER))).toEqual({
      ok: true,
      outcome: "ignored",
    });
    expect(await users.findPlan(anaId)).toBe("free");
  });

  it("answers USER_NOT_FOUND for an unknown user", async () => {
    expect(await applyBillingEvent(activated(EARLIER, "user-404"))).toEqual({
      ok: false,
      error: "USER_NOT_FOUND",
    });
  });

  describe("gateway subscription (RF-16)", () => {
    it("remembers the gateway subscription of a Pro activation", async () => {
      await applyBillingEvent(activated(EARLIER, anaId, "sub_ana"));

      expect(await users.findGatewaySubscriptionId(anaId)).toBe("sub_ana");
    });

    it("forgets it when Pro is deactivated", async () => {
      await applyBillingEvent(activated(EARLIER, anaId, "sub_ana"));

      await applyBillingEvent(deactivated(LATER));

      expect(await users.findGatewaySubscriptionId(anaId)).toBeNull();
    });

    it("keeps it when a stale activation arrives", async () => {
      await applyBillingEvent(activated(LATER, anaId, "sub_new"));

      await applyBillingEvent(activated(EARLIER, anaId, "sub_old"));

      expect(await users.findGatewaySubscriptionId(anaId)).toBe("sub_new");
    });
  });
});
