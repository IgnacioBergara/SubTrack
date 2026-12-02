import { beforeEach, describe, expect, it } from "vitest";
import { makeStartCheckout } from "./start-checkout";
import { FakePaymentGateway } from "./testing/fake-payment-gateway";
import { InMemoryUserRepository } from "./testing/in-memory-user-repository";

const ANA = "user-ana";

describe("startCheckout (RF-13)", () => {
  let users: InMemoryUserRepository;
  let payments: FakePaymentGateway;
  let startCheckout: ReturnType<typeof makeStartCheckout>;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    payments = new FakePaymentGateway();
    startCheckout = makeStartCheckout({ users, payments });
  });

  it("returns the checkout page for a Free user", async () => {
    expect(await startCheckout({ userId: ANA })).toEqual({
      ok: true,
      url: "https://checkout.test/session-1",
    });
  });

  it("asks the gateway for a checkout linked to the user", async () => {
    await startCheckout({ userId: ANA });

    expect(payments.requests).toEqual([{ userId: ANA }]);
  });

  it("answers ALREADY_PRO for a Pro user without creating a checkout", async () => {
    users.setPlan(ANA, "pro");

    expect(await startCheckout({ userId: ANA })).toEqual({ ok: false, error: "ALREADY_PRO" });
    expect(payments.requests).toEqual([]);
  });

  it("lets a gateway error propagate", async () => {
    payments.createCheckout = async () => {
      throw new Error("gateway unavailable");
    };

    await expect(startCheckout({ userId: ANA })).rejects.toThrow("gateway unavailable");
  });
});
