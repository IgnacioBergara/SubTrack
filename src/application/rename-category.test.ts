import { beforeEach, describe, expect, it } from "vitest";
import { makeRenameCategory } from "./rename-category";
import { InMemoryCategoryRepository } from "./testing/in-memory-category-repository";
import { InMemoryUserRepository } from "./testing/in-memory-user-repository";

const ANA = "user-ana";
const BEA = "user-bea";
const NOT_FOUND = { ok: false, error: "NOT_FOUND" };
const REQUIRES_PRO = { ok: false, error: "CATEGORIES_REQUIRE_PRO" };

describe("renameCategory (RF-10)", () => {
  let categories: InMemoryCategoryRepository;
  let users: InMemoryUserRepository;
  let renameCategory: ReturnType<typeof makeRenameCategory>;
  let streamingId: string;

  beforeEach(async () => {
    categories = new InMemoryCategoryRepository();
    users = new InMemoryUserRepository();
    // Las categorías son del plan Pro (RF-12): los dos son Pro salvo en los tests del plan Free.
    users.setPlan(ANA, "pro");
    users.setPlan(BEA, "pro");
    renameCategory = makeRenameCategory({ categories, users });
    streamingId = (
      await categories.create({ userId: ANA, name: "Streaming", nameKey: "streaming" })
    ).id;
    await categories.create({ userId: ANA, name: "Software", nameKey: "software" });
  });

  describe("owner", () => {
    it("renames the category with the normalized name", async () => {
      expect(await renameCategory({ userId: ANA, id: streamingId, name: " Video  y TV " })).toEqual(
        {
          ok: true,
          category: { id: streamingId, name: "Video y TV" },
        },
      );
      expect(await categories.findOwned(ANA, streamingId)).toMatchObject({ name: "Video y TV" });
    });

    it("allows changing only the casing of its own name", async () => {
      const result = await renameCategory({ userId: ANA, id: streamingId, name: "STREAMING" });

      expect(result).toEqual({ ok: true, category: { id: streamingId, name: "STREAMING" } });
    });

    it("rejects the name of another of the user's categories and keeps the old one", async () => {
      expect(await renameCategory({ userId: ANA, id: streamingId, name: "software" })).toEqual({
        ok: false,
        error: "NAME_TAKEN",
      });
      expect(await categories.findOwned(ANA, streamingId)).toMatchObject({ name: "Streaming" });
    });

    it("answers NAME_TAKEN when another request takes the name first", async () => {
      categories.findByNameKey = async () => null;

      expect(await renameCategory({ userId: ANA, id: streamingId, name: "Software" })).toEqual({
        ok: false,
        error: "NAME_TAKEN",
      });
    });

    it.each([
      ["an empty name", " ", "NAME_REQUIRED"],
      ["a name that is too long", "a".repeat(41), "NAME_TOO_LONG"],
    ])("rejects %s", async (_case, name, error) => {
      expect(await renameCategory({ userId: ANA, id: streamingId, name })).toEqual({
        ok: false,
        error,
      });
    });
  });

  it("lets any other storage error propagate", async () => {
    categories.renameOwned = async () => {
      throw new Error("database unavailable");
    };

    await expect(renameCategory({ userId: ANA, id: streamingId, name: "Video" })).rejects.toThrow(
      "database unavailable",
    );
  });

  describe("not the owner (RN-08)", () => {
    it("treats another user's category as not found and keeps its name", async () => {
      expect(await renameCategory({ userId: BEA, id: streamingId, name: "Hijacked" })).toEqual(
        NOT_FOUND,
      );
      expect(await categories.findOwned(ANA, streamingId)).toMatchObject({ name: "Streaming" });
    });

    it("answers NOT_FOUND before validating the name", async () => {
      expect(await renameCategory({ userId: BEA, id: streamingId, name: "" })).toEqual(NOT_FOUND);
    });

    it("returns NOT_FOUND for an id that does not exist", async () => {
      expect(await renameCategory({ userId: ANA, id: "cat-404", name: "Ghost" })).toEqual(
        NOT_FOUND,
      );
    });

    it("returns NOT_FOUND when the category is deleted between the read and the write", async () => {
      categories.renameOwned = async () => null;

      expect(await renameCategory({ userId: ANA, id: streamingId, name: "Late" })).toEqual(
        NOT_FOUND,
      );
    });
  });

  describe("Free plan (RF-12)", () => {
    beforeEach(() => {
      users.setPlan(ANA, "free");
      users.setPlan(BEA, "free");
    });

    it("rejects the rename and keeps the old name", async () => {
      expect(await renameCategory({ userId: ANA, id: streamingId, name: "Video" })).toEqual(
        REQUIRES_PRO,
      );
      expect(await categories.findOwned(ANA, streamingId)).toMatchObject({ name: "Streaming" });
    });

    it("reports the plan before validating the name", async () => {
      expect(await renameCategory({ userId: ANA, id: streamingId, name: " " })).toEqual(
        REQUIRES_PRO,
      );
    });

    it("still answers NOT_FOUND for another user's category (RN-08)", async () => {
      expect(await renameCategory({ userId: BEA, id: streamingId, name: "Video" })).toEqual(
        NOT_FOUND,
      );
    });
  });
});
