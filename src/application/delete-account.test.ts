import { beforeEach, describe, expect, it } from "vitest";
import { makeDeleteAccount } from "./delete-account";
import { FakePasswordHasher } from "./testing/fake-password-hasher";
import { FakePaymentGateway } from "./testing/fake-payment-gateway";
import { InMemoryUserRepository } from "./testing/in-memory-user-repository";

const PASSWORD = "s3cret-pass";
const PRO_SINCE = new Date("2026-12-01T10:00:00.000Z");

describe("deleteAccount (RF-16)", () => {
  let users: InMemoryUserRepository;
  let hasher: FakePasswordHasher;
  let payments: FakePaymentGateway;
  let deleteAccount: ReturnType<typeof makeDeleteAccount>;
  let anaId: string;

  async function register(email: string): Promise<string> {
    return (await users.create({ email, passwordHash: await hasher.hash(PASSWORD) })).id;
  }

  beforeEach(async () => {
    users = new InMemoryUserRepository();
    hasher = new FakePasswordHasher();
    payments = new FakePaymentGateway();
    deleteAccount = makeDeleteAccount({ users, hasher, payments });
    anaId = await register("ana@example.com");
  });

  describe("Free user", () => {
    it("deletes the account", async () => {
      expect(await deleteAccount({ userId: anaId, password: PASSWORD })).toEqual({ ok: true });
      expect(await users.findById(anaId)).toBeNull();
    });

    it("does not call the payment gateway", async () => {
      await deleteAccount({ userId: anaId, password: PASSWORD });

      expect(payments.cancelledSubscriptions).toEqual([]);
    });
  });

  describe("Pro user", () => {
    beforeEach(async () => {
      await users.changePlanIfNewer(anaId, "pro", PRO_SINCE, "sub_ana");
    });

    it("cancels the subscription at the gateway and deletes the account", async () => {
      expect(await deleteAccount({ userId: anaId, password: PASSWORD })).toEqual({ ok: true });

      expect(payments.cancelledSubscriptions).toEqual(["sub_ana"]);
      expect(await users.findById(anaId)).toBeNull();
    });

    it("keeps the account when the gateway cannot cancel, so it can be retried", async () => {
      payments.failCancellations = true;

      await expect(deleteAccount({ userId: anaId, password: PASSWORD })).rejects.toThrow();

      expect(await users.findById(anaId)).not.toBeNull();
      expect(await users.findGatewaySubscriptionId(anaId)).toBe("sub_ana");
    });
  });

  describe("wrong password", () => {
    it("answers INVALID_PASSWORD and keeps the account", async () => {
      expect(await deleteAccount({ userId: anaId, password: "not-my-pass" })).toEqual({
        ok: false,
        error: "INVALID_PASSWORD",
      });
      expect(await users.findById(anaId)).not.toBeNull();
    });

    it("does not cancel the Pro subscription", async () => {
      await users.changePlanIfNewer(anaId, "pro", PRO_SINCE, "sub_ana");

      await deleteAccount({ userId: anaId, password: "not-my-pass" });

      expect(payments.cancelledSubscriptions).toEqual([]);
    });
  });

  it("answers INVALID_PASSWORD when the account was already deleted", async () => {
    await users.delete(anaId);

    expect(await deleteAccount({ userId: anaId, password: PASSWORD })).toEqual({
      ok: false,
      error: "INVALID_PASSWORD",
    });
  });

  it("leaves other users untouched", async () => {
    const betoId = await register("beto@example.com");

    await deleteAccount({ userId: anaId, password: PASSWORD });

    expect(await users.findById(betoId)).toMatchObject({ email: "beto@example.com" });
  });
});
