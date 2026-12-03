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
      expect(await users.changePlanIfNewer(id, "pro", EARLIER)).toBe("changed");
      expect(await prisma.user.findUniqueOrThrow({ where: { id } })).toMatchObject({
        plan: "pro",
        planChangedAt: EARLIER,
      });
    });

    it("applies a newer change", async () => {
      await users.changePlanIfNewer(id, "pro", EARLIER);

      expect(await users.changePlanIfNewer(id, "free", LATER)).toBe("changed");
      expect(await users.findPlan(id)).toBe("free");
    });

    it.each([
      ["the same instant", EARLIER],
      ["an older instant", new Date("2026-12-01T09:00:00.000Z")],
    ])("ignores a change from %s and keeps the plan", async (_case, occurredAt) => {
      await users.changePlanIfNewer(id, "pro", EARLIER);

      expect(await users.changePlanIfNewer(id, "free", occurredAt)).toBe("stale");
      expect(await prisma.user.findUniqueOrThrow({ where: { id } })).toMatchObject({
        plan: "pro",
        planChangedAt: EARLIER,
      });
    });

    it("answers not_found for an unknown user", async () => {
      expect(await users.changePlanIfNewer("user-404", "pro", EARLIER)).toBe("not_found");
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
