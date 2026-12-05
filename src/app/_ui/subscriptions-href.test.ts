import { describe, expect, it } from "vitest";
import { subscriptionsHref } from "./subscriptions-href";

describe("subscriptionsHref (RF-07)", () => {
  it("links to every subscription without filters", () => {
    expect(subscriptionsHref({ status: null, categoryId: null })).toBe("/subscriptions");
  });

  it("filters by status", () => {
    expect(subscriptionsHref({ status: "paused", categoryId: null })).toBe(
      "/subscriptions?status=paused",
    );
  });

  it("filters by category", () => {
    expect(subscriptionsHref({ status: null, categoryId: "cat-1" })).toBe(
      "/subscriptions?categoryId=cat-1",
    );
  });

  it("combines both filters, status first", () => {
    expect(subscriptionsHref({ status: "active", categoryId: "cat-1" })).toBe(
      "/subscriptions?status=active&categoryId=cat-1",
    );
  });

  it("encodes a category id that is not URL-safe", () => {
    expect(subscriptionsHref({ status: null, categoryId: "a b&c" })).toBe(
      "/subscriptions?categoryId=a+b%26c",
    );
  });
});
