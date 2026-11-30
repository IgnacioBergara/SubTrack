import { describe, expect, it } from "vitest";
import { isSubscriptionStatus, SUBSCRIPTION_STATUSES } from "./subscription";

describe("isSubscriptionStatus (RN-06)", () => {
  it.each(SUBSCRIPTION_STATUSES)("accepts %s", (status) => {
    expect(isSubscriptionStatus(status)).toBe(true);
  });

  it.each(["deleted", "Active", "", " active"])("rejects %j", (value) => {
    expect(isSubscriptionStatus(value)).toBe(false);
  });
});
