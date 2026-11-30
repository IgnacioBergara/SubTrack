import { describe, expect, it } from "vitest";
import type { SubscriptionStatus } from "./subscription";
import {
  applyStatusAction,
  isStatusAction,
  STATUS_ACTIONS,
  type StatusAction,
} from "./subscription-status";

const INVALID_TRANSITION = { ok: false, error: "INVALID_TRANSITION" };

describe("applyStatusAction (RF-09)", () => {
  it.each<[SubscriptionStatus, StatusAction, SubscriptionStatus]>([
    ["active", "pause", "paused"],
    ["active", "cancel", "cancelled"],
    ["paused", "resume", "active"],
    ["paused", "cancel", "cancelled"],
  ])("%s + %s → %s", (current, action, expected) => {
    expect(applyStatusAction(current, action)).toEqual({ ok: true, status: expected });
  });

  it.each<[SubscriptionStatus, StatusAction]>([
    ["active", "resume"],
    ["paused", "pause"],
  ])("rejects %s + %s, which would not change anything", (current, action) => {
    expect(applyStatusAction(current, action)).toEqual(INVALID_TRANSITION);
  });

  it.each(STATUS_ACTIONS)(
    "rejects %s on a cancelled subscription: cancelling is final",
    (action) => {
      expect(applyStatusAction("cancelled", action)).toEqual(INVALID_TRANSITION);
    },
  );
});

describe("isStatusAction", () => {
  it.each(STATUS_ACTIONS)("accepts %s", (action) => {
    expect(isStatusAction(action)).toBe(true);
  });

  it.each(["delete", "Pause", "", "active"])("rejects %j", (value) => {
    expect(isStatusAction(value)).toBe(false);
  });
});
