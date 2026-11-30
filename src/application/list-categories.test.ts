import { beforeEach, describe, expect, it } from "vitest";
import { makeListCategories } from "./list-categories";
import { InMemoryCategoryRepository } from "./testing/in-memory-category-repository";

const ANA = "user-ana";
const BEA = "user-bea";

describe("listCategories (RF-10)", () => {
  let categories: InMemoryCategoryRepository;
  let listCategories: ReturnType<typeof makeListCategories>;

  async function add(userId: string, name: string) {
    await categories.create({ userId, name, nameKey: name.toLowerCase() });
  }

  beforeEach(() => {
    categories = new InMemoryCategoryRepository();
    listCategories = makeListCategories({ categories });
  });

  it("returns an empty list when the user has no categories", async () => {
    expect(await listCategories({ userId: ANA })).toEqual([]);
  });

  it("returns only the user's categories, without the owner (RN-08)", async () => {
    await add(ANA, "Streaming");
    await add(BEA, "Gimnasio");

    expect(await listCategories({ userId: ANA })).toEqual([{ id: "cat-1", name: "Streaming" }]);
  });

  it("sorts by name ignoring casing and accents", async () => {
    await add(ANA, "software");
    await add(ANA, "Música");
    await add(ANA, "Banco");
    await add(ANA, "mascotas");

    const names = (await listCategories({ userId: ANA })).map((c) => c.name);
    expect(names).toEqual(["Banco", "mascotas", "Música", "software"]);
  });
});
