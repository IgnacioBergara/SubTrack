import { beforeEach, describe, expect, it } from "vitest";
import { makeDeleteCategory } from "./delete-category";
import { InMemoryCategoryRepository } from "./testing/in-memory-category-repository";

const ANA = "user-ana";
const BEA = "user-bea";
const NOT_FOUND = { ok: false, error: "NOT_FOUND" };

describe("deleteCategory (RF-10)", () => {
  let categories: InMemoryCategoryRepository;
  let deleteCategory: ReturnType<typeof makeDeleteCategory>;
  let streamingId: string;

  beforeEach(async () => {
    categories = new InMemoryCategoryRepository();
    deleteCategory = makeDeleteCategory({ categories });
    streamingId = (
      await categories.create({ userId: ANA, name: "Streaming", nameKey: "streaming" })
    ).id;
  });

  it("deletes the owner's category when no subscription uses it", async () => {
    expect(await deleteCategory({ userId: ANA, id: streamingId })).toEqual({ ok: true });
    expect(categories.all()).toEqual([]);
  });

  it("refuses to delete a category that a subscription uses, and keeps it", async () => {
    categories.markInUse(streamingId);

    expect(await deleteCategory({ userId: ANA, id: streamingId })).toEqual({
      ok: false,
      error: "CATEGORY_IN_USE",
    });
    expect(categories.all()).toHaveLength(1);
  });

  it("treats another user's category as not found and keeps it (RN-08)", async () => {
    expect(await deleteCategory({ userId: BEA, id: streamingId })).toEqual(NOT_FOUND);
    expect(categories.all()).toHaveLength(1);
  });

  it("answers NOT_FOUND to another user even when the category is in use", async () => {
    categories.markInUse(streamingId);

    expect(await deleteCategory({ userId: BEA, id: streamingId })).toEqual(NOT_FOUND);
  });

  it("returns NOT_FOUND for an id that does not exist", async () => {
    expect(await deleteCategory({ userId: ANA, id: "cat-404" })).toEqual(NOT_FOUND);
  });
});
