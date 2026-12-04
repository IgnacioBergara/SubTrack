import { describe, expect, it } from "vitest";
import { statusActionLabel, statusActionsFor } from "./status-actions";

describe("statusActionsFor (RF-09, RN-06)", () => {
  it("offers pausing and cancelling an active subscription", () => {
    expect(statusActionsFor("active")).toEqual(["pause", "cancel"]);
  });

  it("offers resuming and cancelling a paused subscription", () => {
    expect(statusActionsFor("paused")).toEqual(["resume", "cancel"]);
  });

  it("offers nothing for a cancelled subscription: cancelling is final", () => {
    expect(statusActionsFor("cancelled")).toEqual([]);
  });
});

describe("statusActionLabel", () => {
  it.each([
    ["pause", "Pausar"],
    ["resume", "Reanudar"],
    ["cancel", "Cancelar"],
  ] as const)("names the %s action in Spanish", (action, label) => {
    expect(statusActionLabel(action)).toBe(label);
  });
});
