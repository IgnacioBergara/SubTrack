import { beforeEach, describe, expect, it } from "vitest";
import { makeCreateCategory } from "./create-category";
import { InMemoryCategoryRepository } from "./testing/in-memory-category-repository";
import { InMemoryUserRepository } from "./testing/in-memory-user-repository";

const ANA = "user-ana";
const BEA = "user-bea";
const REQUIRES_PRO = { ok: false, error: "CATEGORIES_REQUIRE_PRO" };

describe("createCategory (RF-10)", () => {
  let categories: InMemoryCategoryRepository;
  let users: InMemoryUserRepository;
  let createCategory: ReturnType<typeof makeCreateCategory>;

  beforeEach(() => {
    categories = new InMemoryCategoryRepository();
    users = new InMemoryUserRepository();
    // Las categorías son del plan Pro (RF-12): los dos son Pro salvo en los tests del plan Free.
    users.setPlan(ANA, "pro");
    users.setPlan(BEA, "pro");
    createCategory = makeCreateCategory({ categories, users });
  });

  it("creates the category and returns it without the owner", async () => {
    expect(await createCategory({ userId: ANA, name: "Streaming" })).toEqual({
      ok: true,
      category: { id: "cat-1", name: "Streaming" },
    });
  });

  it("stores the normalized name for the user", async () => {
    await createCategory({ userId: ANA, name: "  Casa   y hogar " });

    expect(categories.all()).toEqual([{ id: "cat-1", userId: ANA, name: "Casa y hogar" }]);
  });

  it.each([
    ["an empty name", "  ", "NAME_REQUIRED"],
    ["a name that is too long", "a".repeat(41), "NAME_TOO_LONG"],
  ])("rejects %s and stores nothing", async (_case, name, error) => {
    expect(await createCategory({ userId: ANA, name })).toEqual({ ok: false, error });
    expect(categories.all()).toEqual([]);
  });

  describe("unique name per user", () => {
    beforeEach(async () => {
      await createCategory({ userId: ANA, name: "Streaming" });
    });

    it("rejects a name the user already has, ignoring casing and spaces", async () => {
      expect(await createCategory({ userId: ANA, name: "  STREAMING " })).toEqual({
        ok: false,
        error: "NAME_TAKEN",
      });
      expect(categories.all()).toHaveLength(1);
    });

    it("lets another user have a category with the same name", async () => {
      const result = await createCategory({ userId: BEA, name: "Streaming" });

      expect(result.ok).toBe(true);
    });

    it("answers NAME_TAKEN when another request takes the name first", async () => {
      // Simula la carrera: la verificación previa no ve la categoría, pero la base la rechaza.
      categories.findByNameKey = async () => null;

      expect(await createCategory({ userId: ANA, name: "Streaming" })).toEqual({
        ok: false,
        error: "NAME_TAKEN",
      });
    });
  });

  describe("Free plan (RF-12)", () => {
    beforeEach(() => {
      users.setPlan(ANA, "free");
    });

    it("rejects the category and stores nothing", async () => {
      expect(await createCategory({ userId: ANA, name: "Streaming" })).toEqual(REQUIRES_PRO);
      expect(categories.all()).toEqual([]);
    });

    it("reports the plan before validating the name", async () => {
      expect(await createCategory({ userId: ANA, name: " " })).toEqual(REQUIRES_PRO);
    });
  });

  it("lets any other storage error propagate", async () => {
    categories.create = async () => {
      throw new Error("database unavailable");
    };

    await expect(createCategory({ userId: ANA, name: "Streaming" })).rejects.toThrow(
      "database unavailable",
    );
  });
});
