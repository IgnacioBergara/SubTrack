import { beforeEach, describe, expect, it } from "vitest";
import { makeGetAccount } from "./get-account";
import { InMemoryUserRepository } from "./testing/in-memory-user-repository";

describe("getAccount (RF-14, RF-16)", () => {
  let users: InMemoryUserRepository;
  let getAccount: ReturnType<typeof makeGetAccount>;
  let anaId: string;

  beforeEach(async () => {
    users = new InMemoryUserRepository();
    getAccount = makeGetAccount({ users });
    anaId = (await users.create({ email: "ana@example.com", passwordHash: "h" })).id;
  });

  it("answers the email and the default alert settings of a new Free account", async () => {
    expect(await getAccount({ userId: anaId })).toEqual({
      email: "ana@example.com",
      alertDaysBefore: 3,
      alertsEnabled: false,
    });
  });

  it("answers the chosen alert days, enabled for a Pro account", async () => {
    users.setPlan(anaId, "pro");
    await users.updateAlertDaysBefore(anaId, 7);

    expect(await getAccount({ userId: anaId })).toEqual({
      email: "ana@example.com",
      alertDaysBefore: 7,
      alertsEnabled: true,
    });
  });

  it("never exposes the password hash", async () => {
    expect(await getAccount({ userId: anaId })).not.toHaveProperty("passwordHash");
  });

  it("answers null for an account that no longer exists", async () => {
    expect(await getAccount({ userId: "user-gone" })).toBeNull();
  });
});
