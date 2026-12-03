import { PrismaClient } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { EmailAlreadyTakenError } from "@/application/ports/user-repository";
import { PrismaUserRepository } from "./prisma-user-repository";

const prisma = new PrismaClient();
const users = new PrismaUserRepository(prisma);

beforeEach(async () => {
  await prisma.user.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("PrismaUserRepository", () => {
  describe("findByEmail", () => {
    it("returns null when no user has that email", async () => {
      expect(await users.findByEmail("nobody@example.com")).toBeNull();
    });

    it("returns the stored user with its id, email and password hash", async () => {
      const created = await users.create({ email: "ana@example.com", passwordHash: "hash-1" });

      expect(await users.findByEmail("ana@example.com")).toEqual({
        id: created.id,
        email: "ana@example.com",
        passwordHash: "hash-1",
      });
    });
  });

  describe("findPlan (RF-12)", () => {
    it("returns free for a new account (RN-07)", async () => {
      const { id } = await users.create({ email: "ana@example.com", passwordHash: "hash-1" });

      expect(await users.findPlan(id)).toBe("free");
    });

    it("returns the stored plan", async () => {
      const { id } = await users.create({ email: "ana@example.com", passwordHash: "hash-1" });
      await prisma.user.update({ where: { id }, data: { plan: "pro" } });

      expect(await users.findPlan(id)).toBe("pro");
    });
  });

  describe("changePlanIfNewer (RF-13)", () => {
    const EARLIER = new Date("2026-12-01T10:00:00.000Z");
    const LATER = new Date("2026-12-01T11:00:00.000Z");
    let id: string;

    beforeEach(async () => {
      ({ id } = await users.create({ email: "ana@example.com", passwordHash: "hash-1" }));
    });

    it("changes the plan of a user who never had a plan change", async () => {
      expect(await users.changePlanIfNewer(id, "pro", EARLIER, "sub_1")).toBe("changed");
      expect(await prisma.user.findUniqueOrThrow({ where: { id } })).toMatchObject({
        plan: "pro",
        planChangedAt: EARLIER,
      });
    });

    it("applies a newer change", async () => {
      await users.changePlanIfNewer(id, "pro", EARLIER, "sub_1");

      expect(await users.changePlanIfNewer(id, "free", LATER, null)).toBe("changed");
      expect(await users.findPlan(id)).toBe("free");
    });

    it.each([
      ["the same instant", EARLIER],
      ["an older instant", new Date("2026-12-01T09:00:00.000Z")],
    ])("ignores a change from %s and keeps the plan", async (_case, occurredAt) => {
      await users.changePlanIfNewer(id, "pro", EARLIER, "sub_1");

      expect(await users.changePlanIfNewer(id, "free", occurredAt, null)).toBe("stale");
      expect(await prisma.user.findUniqueOrThrow({ where: { id } })).toMatchObject({
        plan: "pro",
        planChangedAt: EARLIER,
      });
    });

    it("stores the gateway subscription together with the plan (RF-16)", async () => {
      await users.changePlanIfNewer(id, "pro", EARLIER, "sub_ana");

      expect(await users.findGatewaySubscriptionId(id)).toBe("sub_ana");
    });

    it("clears the gateway subscription when the user goes back to Free (RF-16)", async () => {
      await users.changePlanIfNewer(id, "pro", EARLIER, "sub_ana");

      await users.changePlanIfNewer(id, "free", LATER, null);

      expect(await users.findGatewaySubscriptionId(id)).toBeNull();
    });

    it("keeps the gateway subscription when the change is stale (RF-16)", async () => {
      await users.changePlanIfNewer(id, "pro", LATER, "sub_new");

      await users.changePlanIfNewer(id, "pro", EARLIER, "sub_old");

      expect(await users.findGatewaySubscriptionId(id)).toBe("sub_new");
    });

    it("has no gateway subscription before any plan change (RF-16)", async () => {
      expect(await users.findGatewaySubscriptionId(id)).toBeNull();
    });

    it("answers not_found for an unknown user", async () => {
      expect(await users.changePlanIfNewer("user-404", "pro", EARLIER, "sub_1")).toBe("not_found");
    });
  });

  describe("findAlertRecipients (RF-14)", () => {
    async function createUser(email: string, data: { plan?: "free" | "pro"; days?: number }) {
      const { id } = await users.create({ email, passwordHash: "hash" });
      await prisma.user.update({
        where: { id },
        data: { plan: data.plan, alertDaysBefore: data.days },
      });
      return id;
    }

    it("returns only Pro users, with their email and N", async () => {
      const anaId = await createUser("ana@example.com", { plan: "pro", days: 7 });
      await createUser("bea@example.com", { plan: "free" });

      expect(await users.findAlertRecipients()).toEqual([
        { userId: anaId, email: "ana@example.com", alertDaysBefore: 7 },
      ]);
    });

    it("uses 3 days for a user who never changed it (RN-09)", async () => {
      const anaId = await createUser("ana@example.com", { plan: "pro" });

      expect(await users.findAlertRecipients()).toEqual([
        { userId: anaId, email: "ana@example.com", alertDaysBefore: 3 },
      ]);
    });

    it("returns every Pro user", async () => {
      await createUser("ana@example.com", { plan: "pro" });
      await createUser("bea@example.com", { plan: "pro" });

      const emails = (await users.findAlertRecipients()).map((recipient) => recipient.email);
      expect(emails.sort()).toEqual(["ana@example.com", "bea@example.com"]);
    });
  });

  describe("alert settings (RF-14, RN-09)", () => {
    let id: string;

    beforeEach(async () => {
      ({ id } = await users.create({ email: "ana@example.com", passwordHash: "hash-1" }));
    });

    it("returns the plan and the default N of a new account", async () => {
      expect(await users.findAlertSettings(id)).toEqual({ plan: "free", alertDaysBefore: 3 });
    });

    it("stores a new N", async () => {
      await prisma.user.update({ where: { id }, data: { plan: "pro" } });

      await users.updateAlertDaysBefore(id, 10);

      expect(await users.findAlertSettings(id)).toEqual({ plan: "pro", alertDaysBefore: 10 });
    });

    it.each([0, 31])("lets the database reject an N of %i", async (days) => {
      await expect(users.updateAlertDaysBefore(id, days)).rejects.toThrow();
      expect(await users.findAlertSettings(id)).toMatchObject({ alertDaysBefore: 3 });
    });
  });

  describe("findById (RF-16)", () => {
    it("returns the stored user", async () => {
      const created = await users.create({ email: "ana@example.com", passwordHash: "hash-1" });

      expect(await users.findById(created.id)).toEqual({
        id: created.id,
        email: "ana@example.com",
        passwordHash: "hash-1",
      });
    });

    it("returns null when the user does not exist", async () => {
      expect(await users.findById("user-404")).toBeNull();
    });
  });

  describe("delete (RF-16)", () => {
    /** Un usuario con una sesión, una categoría, una suscripción en ella y un aviso enviado. */
    async function userWithData(email: string): Promise<string> {
      const { id: userId } = await users.create({ email, passwordHash: "hash-1" });
      await prisma.session.create({
        data: { userId, tokenHash: `token-${email}`, expiresAt: new Date("2099-12-31") },
      });
      const category = await prisma.category.create({
        data: { userId, name: "Streaming", nameKey: "streaming" },
      });
      const subscription = await prisma.subscription.create({
        data: {
          userId,
          name: "Netflix",
          amountCents: 1099,
          currency: "USD",
          cycle: "monthly",
          startDate: new Date("2026-01-15"),
          categoryId: category.id,
        },
      });
      await prisma.renewalAlert.create({
        data: {
          subscriptionId: subscription.id,
          renewalDate: new Date("2026-12-15"),
          claimedAt: new Date("2026-12-12T09:00:00.000Z"),
        },
      });
      return userId;
    }

    async function rowsOf(userId: string) {
      const [sessions, categories, subscriptions, alerts] = await Promise.all([
        prisma.session.count({ where: { userId } }),
        prisma.category.count({ where: { userId } }),
        prisma.subscription.count({ where: { userId } }),
        prisma.renewalAlert.count({ where: { subscription: { userId } } }),
      ]);
      return { sessions, categories, subscriptions, alerts };
    }

    it("deletes the user with its sessions, categories, subscriptions and alerts", async () => {
      const anaId = await userWithData("ana@example.com");

      await users.delete(anaId);

      expect(await users.findById(anaId)).toBeNull();
      expect(await rowsOf(anaId)).toEqual({
        sessions: 0,
        categories: 0,
        subscriptions: 0,
        alerts: 0,
      });
    });

    it("leaves the data of other users untouched", async () => {
      const anaId = await userWithData("ana@example.com");
      const betoId = await userWithData("beto@example.com");

      await users.delete(anaId);

      expect(await users.findById(betoId)).not.toBeNull();
      expect(await rowsOf(betoId)).toEqual({
        sessions: 1,
        categories: 1,
        subscriptions: 1,
        alerts: 1,
      });
    });

    it("does nothing when the user no longer exists", async () => {
      await expect(users.delete("user-404")).resolves.toBeUndefined();
    });
  });

  describe("create", () => {
    it("persists the user and returns it with a generated id", async () => {
      const user = await users.create({ email: "ana@example.com", passwordHash: "hash-1" });

      expect(user).toEqual({
        id: expect.any(String),
        email: "ana@example.com",
        passwordHash: "hash-1",
      });
      expect(await prisma.user.count()).toBe(1);
    });

    it("throws EmailAlreadyTakenError when the email already exists", async () => {
      await users.create({ email: "ana@example.com", passwordHash: "hash-1" });

      await expect(
        users.create({ email: "ana@example.com", passwordHash: "hash-2" }),
      ).rejects.toBeInstanceOf(EmailAlreadyTakenError);
    });

    it("keeps a single row when two creations race for the same email", async () => {
      const results = await Promise.allSettled([
        users.create({ email: "ana@example.com", passwordHash: "hash-1" }),
        users.create({ email: "ana@example.com", passwordHash: "hash-2" }),
      ]);

      expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
      expect(await prisma.user.count()).toBe(1);
    });
  });
});
