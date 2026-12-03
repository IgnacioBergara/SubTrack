import { describe, expect, it } from "vitest";
import { type SubscriptionCsvRow, toSubscriptionsCsv } from "./subscriptions-csv";

const HEADER = "name,category,amount,currency,cycle,startDate,nextRenewal,monthlyCost,status";

function row(overrides: Partial<SubscriptionCsvRow> = {}): SubscriptionCsvRow {
  return {
    id: "sub-1",
    name: "Netflix",
    amountCents: 1_099,
    currency: "USD",
    cycle: "monthly",
    startDate: "2026-01-05",
    status: "active",
    statusChangedAt: "2026-01-05T00:00:00.000Z",
    categoryId: "cat-1",
    nextRenewal: "2026-12-05",
    monthlyCostCents: 1_099,
    categoryName: "Streaming",
    ...overrides,
  };
}

/** Las líneas del CSV, sin la última vacía que deja el CRLF final. */
function lines(csv: string): string[] {
  return csv.split("\r\n").slice(0, -1);
}

describe("toSubscriptionsCsv (RF-15)", () => {
  it("has only the header for a user without subscriptions", () => {
    expect(toSubscriptionsCsv([])).toBe(`${HEADER}\r\n`);
  });

  it("writes one line per subscription with the list columns, without internal ids", () => {
    expect(lines(toSubscriptionsCsv([row()]))).toEqual([
      HEADER,
      "Netflix,Streaming,10.99,USD,monthly,2026-01-05,2026-12-05,10.99,active",
    ]);
  });

  it("keeps the order it receives", () => {
    const csv = toSubscriptionsCsv([row({ name: "Spotify" }), row({ name: "Netflix" })]);

    expect(lines(csv).map((line) => line.split(",")[0])).toEqual(["name", "Spotify", "Netflix"]);
  });

  it("leaves the category and the next renewal empty when there are none (RN-06)", () => {
    const paused = row({
      status: "paused",
      categoryId: null,
      categoryName: null,
      nextRenewal: null,
      monthlyCostCents: 0,
    });

    expect(lines(toSubscriptionsCsv([paused]))[1]).toBe(
      "Netflix,,10.99,USD,monthly,2026-01-05,,0.00,paused",
    );
  });

  it("writes amounts in units with two decimals and a decimal point", () => {
    const csv = toSubscriptionsCsv([row({ amountCents: 123_405, monthlyCostCents: 5 })]);

    expect(lines(csv)[1]).toContain(",1234.05,USD,");
    expect(lines(csv)[1]).toContain(",0.05,active");
  });

  describe("escaping (RFC 4180)", () => {
    it.each([
      ["a comma", "Casa, hogar", '"Casa, hogar"'],
      ["double quotes", 'Plan "Pro"', '"Plan ""Pro"""'],
      ["a line break", "Línea 1\nLínea 2", '"Línea 1\nLínea 2"'],
    ])("quotes a value with %s", (_case, name, expected) => {
      expect(toSubscriptionsCsv([row({ name })])).toContain(`\r\n${expected},Streaming,`);
    });
  });

  describe("formula injection", () => {
    it.each(['=HYPERLINK("x")', "+1", "-1", "@SUM(A1)"])(
      "neutralizes a value starting like a formula: %s",
      (name) => {
        const line = lines(toSubscriptionsCsv([row({ name })]))[1] ?? "";

        expect(line.replace(/^"/, "").startsWith(`'${name.slice(0, 1)}`)).toBe(true);
      },
    );

    it("also protects the category name", () => {
      expect(lines(toSubscriptionsCsv([row({ categoryName: "=1+1" })]))[1]).toContain(",'=1+1,");
    });
  });
});
