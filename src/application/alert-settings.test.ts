import { beforeEach, describe, expect, it } from "vitest";
import { makeGetAlertSettings, makeUpdateAlertSettings } from "./alert-settings";
import { InMemoryUserRepository } from "./testing/in-memory-user-repository";

describe("alert settings (RF-14)", () => {
  let users: InMemoryUserRepository;
  let getAlertSettings: ReturnType<typeof makeGetAlertSettings>;
  let updateAlertSettings: ReturnType<typeof makeUpdateAlertSettings>;
  let anaId: string;

  beforeEach(async () => {
    users = new InMemoryUserRepository();
    getAlertSettings = makeGetAlertSettings({ users });
    updateAlertSettings = makeUpdateAlertSettings({ users });
    anaId = (await users.create({ email: "ana@example.com", passwordHash: "h" })).id;
  });

  describe("getAlertSettings", () => {
    it("returns the default N and no alerts on Free (RN-09)", async () => {
      expect(await getAlertSettings({ userId: anaId })).toEqual({
        alertDaysBefore: 3,
        alertsEnabled: false,
      });
    });

    it("turns alerts on for Pro and returns the user's N", async () => {
      users.setPlan(anaId, "pro");
      users.setAlertDaysBefore(anaId, 7);

      expect(await getAlertSettings({ userId: anaId })).toEqual({
        alertDaysBefore: 7,
        alertsEnabled: true,
      });
    });
  });

  describe("updateAlertSettings (RN-09)", () => {
    it("stores the new N and returns the settings", async () => {
      users.setPlan(anaId, "pro");

      expect(await updateAlertSettings({ userId: anaId, alertDaysBefore: 10 })).toEqual({
        ok: true,
        settings: { alertDaysBefore: 10, alertsEnabled: true },
      });
      expect(await users.findAlertSettings(anaId)).toMatchObject({ alertDaysBefore: 10 });
    });

    it("lets a Free user set N ahead of upgrading", async () => {
      expect(await updateAlertSettings({ userId: anaId, alertDaysBefore: 5 })).toEqual({
        ok: true,
        settings: { alertDaysBefore: 5, alertsEnabled: false },
      });
    });

    it.each([0, 31, 2.5])("rejects %s and keeps the stored N", async (days) => {
      expect(await updateAlertSettings({ userId: anaId, alertDaysBefore: days })).toEqual({
        ok: false,
        error: "ALERT_DAYS_INVALID",
      });
      expect(await users.findAlertSettings(anaId)).toMatchObject({ alertDaysBefore: 3 });
    });
  });
});
