import { beforeEach, describe, expect, it } from "vitest";
import { makeCreateCategory } from "./create-category";
import { InMemoryCategoryRepository } from "./testing/in-memory-category-repository";

const ANA = "user-ana";
const BEA = "user-bea";

describe("createCategory (RF-10)", () => {
  let categories: InMemoryCategoryRepository;
  let createCategory: ReturnType<typeof makeCreateCategory>;

  beforeEach(() => {
    categories = new InMemoryCategoryRepository();
    createCategory = makeCreateCategory({ categories });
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

  it("lets any other storage error propagate", async () => {
    categories.create = async () => {
      throw new Error("database unavailable");
    };

    await expect(createCategory({ userId: ANA, name: "Streaming" })).rejects.toThrow(
      "database unavailable",
    );
  });
});
