import { PrismaClient } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { CategoryNameTakenError } from "@/application/ports/category-repository";
import type { Category } from "@/domain/category";
import { PrismaCategoryRepository } from "./prisma-category-repository";

const prisma = new PrismaClient();
const categories = new PrismaCategoryRepository(prisma);

let anaId: string;
let beaId: string;
let streaming: Category;

async function subscriptionIn(userId: string, categoryId: string) {
  await prisma.subscription.create({
    data: {
      userId,
      categoryId,
      name: "Netflix",
      amountCents: 1_099,
      currency: "USD",
      cycle: "monthly",
      startDate: new Date("2026-01-15T00:00:00.000Z"),
    },
  });
}

beforeEach(async () => {
  // Borrar los usuarios arrastra sus suscripciones y categorías.
  await prisma.user.deleteMany();
  anaId = (await prisma.user.create({ data: { email: "ana@example.com", passwordHash: "h" } })).id;
  beaId = (await prisma.user.create({ data: { email: "bea@example.com", passwordHash: "h" } })).id;
  streaming = await categories.create({ userId: anaId, name: "Streaming", nameKey: "streaming" });
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("PrismaCategoryRepository", () => {
  describe("create", () => {
    it("persists the category and returns it with a generated id", () => {
      expect(streaming).toEqual({ id: expect.any(String), userId: anaId, name: "Streaming" });
    });

    it("throws CategoryNameTakenError when the user already has that name key", async () => {
      await expect(
        categories.create({ userId: anaId, name: "STREAMING", nameKey: "streaming" }),
      ).rejects.toBeInstanceOf(CategoryNameTakenError);
    });

    it("lets another user use the same name key", async () => {
      const bea = await categories.create({
        userId: beaId,
        name: "Streaming",
        nameKey: "streaming",
      });

      expect(bea.userId).toBe(beaId);
    });
  });

  describe("queries (RN-08)", () => {
    it("findByUser returns only the user's categories", async () => {
      await categories.create({ userId: beaId, name: "Gym", nameKey: "gym" });

      expect(await categories.findByUser(anaId)).toEqual([streaming]);
    });

    it("findOwned returns the category to its owner and null to anyone else", async () => {
      expect(await categories.findOwned(anaId, streaming.id)).toEqual(streaming);
      expect(await categories.findOwned(beaId, streaming.id)).toBeNull();
      expect(await categories.findOwned(anaId, "missing-id")).toBeNull();
    });

    it("findByNameKey looks only among the user's categories", async () => {
      expect(await categories.findByNameKey(anaId, "streaming")).toEqual(streaming);
      expect(await categories.findByNameKey(beaId, "streaming")).toBeNull();
    });
  });

  describe("renameOwned", () => {
    it("renames the owner's category and returns it", async () => {
      const renamed = await categories.renameOwned(anaId, streaming.id, "Video", "video");

      expect(renamed).toEqual({ ...streaming, name: "Video" });
      expect(await categories.findByNameKey(anaId, "video")).toEqual(renamed);
    });

    it("returns null and changes nothing for another user or a missing id", async () => {
      expect(await categories.renameOwned(beaId, streaming.id, "Hijacked", "hijacked")).toBeNull();
      expect(await categories.renameOwned(anaId, "missing-id", "Ghost", "ghost")).toBeNull();
      expect(await categories.findOwned(anaId, streaming.id)).toEqual(streaming);
    });

    it("throws CategoryNameTakenError when another of the user's categories has the key", async () => {
      await categories.create({ userId: anaId, name: "Software", nameKey: "software" });

      await expect(
        categories.renameOwned(anaId, streaming.id, "Software", "software"),
      ).rejects.toBeInstanceOf(CategoryNameTakenError);
    });
  });

  describe("deleteOwned (RF-10)", () => {
    it("deletes the owner's category when no subscription uses it", async () => {
      expect(await categories.deleteOwned(anaId, streaming.id)).toBe("deleted");
      expect(await categories.findOwned(anaId, streaming.id)).toBeNull();
    });

    it("answers in_use and keeps the category when a subscription uses it", async () => {
      await subscriptionIn(anaId, streaming.id);

      expect(await categories.deleteOwned(anaId, streaming.id)).toBe("in_use");
      expect(await categories.findOwned(anaId, streaming.id)).toEqual(streaming);
    });

    it("answers not_found for another user, even when the category is in use", async () => {
      await subscriptionIn(anaId, streaming.id);

      expect(await categories.deleteOwned(beaId, streaming.id)).toBe("not_found");
      expect(await categories.findOwned(anaId, streaming.id)).toEqual(streaming);
    });

    it("answers not_found for an id that does not exist", async () => {
      expect(await categories.deleteOwned(anaId, "missing-id")).toBe("not_found");
    });
  });

  it("deleting a user removes their categories, even the ones their subscriptions use", async () => {
    await subscriptionIn(anaId, streaming.id);

    await prisma.user.delete({ where: { id: anaId } });

    expect(await prisma.category.count({ where: { userId: anaId } })).toBe(0);
  });
});
