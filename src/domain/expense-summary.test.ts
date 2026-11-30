import { describe, expect, it } from "vitest";
import { type ExpenseItem, summarizeExpenses } from "./expense-summary";

function item(overrides: Partial<ExpenseItem>): ExpenseItem {
  return {
    amountCents: 1_000,
    cycle: "monthly",
    currency: "USD",
    status: "active",
    categoryId: null,
    ...overrides,
  };
}

describe("summarizeExpenses (RF-11)", () => {
  it("returns no totals when there are no subscriptions", () => {
    expect(summarizeExpenses([])).toEqual([]);
  });

  it("adds the monthly and yearly cost of the active subscriptions", () => {
    const [usd] = summarizeExpenses([
      item({ amountCents: 1_000 }),
      item({ amountCents: 12_000, cycle: "yearly" }),
    ]);

    expect(usd).toMatchObject({ currency: "USD", monthlyCents: 2_000, yearlyCents: 24_000 });
  });

  it("ignores paused and cancelled subscriptions (RN-06)", () => {
    const summary = summarizeExpenses([
      item({ amountCents: 1_000 }),
      item({ amountCents: 5_000, status: "paused" }),
      item({ amountCents: 7_000, status: "cancelled" }),
    ]);

    expect(summary).toMatchObject([{ monthlyCents: 1_000, yearlyCents: 12_000 }]);
  });

  it("leaves out a currency whose subscriptions are all inactive", () => {
    expect(summarizeExpenses([item({ status: "paused" })])).toEqual([]);
  });

  it("keeps each currency apart, sorted by code, since amounts are not converted", () => {
    const summary = summarizeExpenses([
      item({ currency: "UYU", amountCents: 50_000 }),
      item({ currency: "USD", amountCents: 1_000 }),
      item({ currency: "UYU", amountCents: 30_000 }),
    ]);

    expect(summary.map(({ currency, monthlyCents }) => ({ currency, monthlyCents }))).toEqual([
      { currency: "USD", monthlyCents: 1_000 },
      { currency: "UYU", monthlyCents: 80_000 },
    ]);
  });

  it("adds the same rounded monthly cost shown for each subscription, and the exact yearly cost", () => {
    // Cada semanal de 1 000 se muestra como 4 333 por mes y suma 52 000 por año.
    const [usd] = summarizeExpenses([
      item({ amountCents: 1_000, cycle: "weekly" }),
      item({ amountCents: 1_000, cycle: "weekly" }),
    ]);

    expect(usd).toMatchObject({ monthlyCents: 8_666, yearlyCents: 104_000 });
  });

  describe("breakdown by category", () => {
    function summarizeSample() {
      const summary = summarizeExpenses([
        item({ categoryId: "cat-music", amountCents: 1_000 }),
        item({ categoryId: "cat-video", amountCents: 1_500 }),
        item({ categoryId: "cat-video", amountCents: 2_000 }),
        item({ categoryId: null, amountCents: 500 }),
        item({ categoryId: "cat-gym", amountCents: 9_000, status: "cancelled" }),
      ]);
      return { summary, categories: summary[0]?.categories ?? [] };
    }

    it("groups the cost of each category, with uncategorized subscriptions under null", () => {
      const { categories } = summarizeSample();

      expect(categories).toEqual(
        expect.arrayContaining([
          { categoryId: "cat-video", monthlyCents: 3_500, yearlyCents: 42_000 },
          { categoryId: "cat-music", monthlyCents: 1_000, yearlyCents: 12_000 },
          { categoryId: null, monthlyCents: 500, yearlyCents: 6_000 },
        ]),
      );
    });

    it("sorts categories from the highest monthly cost to the lowest", () => {
      const { categories } = summarizeSample();

      expect(categories.map((c) => c.categoryId)).toEqual(["cat-video", "cat-music", null]);
    });

    it("leaves out categories with only inactive subscriptions (RN-06)", () => {
      const { categories } = summarizeSample();

      expect(categories.map((c) => c.categoryId)).not.toContain("cat-gym");
    });

    it("adds up exactly to the totals of the currency", () => {
      const { summary, categories } = summarizeSample();
      const [usd] = summary;
      const sum = (key: "monthlyCents" | "yearlyCents") =>
        categories.reduce((total, c) => total + c[key], 0);

      expect(sum("monthlyCents")).toBe(usd?.monthlyCents);
      expect(sum("yearlyCents")).toBe(usd?.yearlyCents);
    });

    it("puts uncategorized subscriptions last when they tie with a category", () => {
      const [usd] = summarizeExpenses([
        item({ categoryId: null, amountCents: 1_000 }),
        item({ categoryId: "cat-video", amountCents: 1_000 }),
      ]);

      expect(usd?.categories.map((c) => c.categoryId)).toEqual(["cat-video", null]);
    });
  });
});
