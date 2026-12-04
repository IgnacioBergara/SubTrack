import { beforeEach, describe, expect, it } from "vitest";
import { makeGetPlan } from "./get-plan";
import { InMemoryUserRepository } from "./testing/in-memory-user-repository";

describe("getPlan (RF-12, RF-13)", () => {
  let users: InMemoryUserRepository;
  let getPlan: ReturnType<typeof makeGetPlan>;
  let anaId: string;

  beforeEach(async () => {
    users = new InMemoryUserRepository();
    getPlan = makeGetPlan({ users });
    anaId = (await users.create({ email: "ana@example.com", passwordHash: "h" })).id;
  });

  it("answers Free with its limit of active subscriptions for a new account (RN-07)", async () => {
    expect(await getPlan({ userId: anaId })).toEqual({ plan: "free", activeSubscriptionLimit: 5 });
  });

  it("answers Pro without a limit", async () => {
    users.setPlan(anaId, "pro");

    expect(await getPlan({ userId: anaId })).toEqual({
      plan: "pro",
      activeSubscriptionLimit: null,
    });
  });
});
