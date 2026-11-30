import { describe, expect, it } from "vitest";
import { categoryNameKey, MAX_CATEGORY_NAME_LENGTH, validateCategoryName } from "./category";

describe("validateCategoryName (RF-10)", () => {
  it("accepts a name and returns it unchanged", () => {
    expect(validateCategoryName("Streaming")).toEqual({ ok: true, name: "Streaming" });
  });

  it("keeps the casing the user chose", () => {
    expect(validateCategoryName("IA y Software")).toEqual({ ok: true, name: "IA y Software" });
  });

  it("trims surrounding whitespace and collapses repeated inner spaces", () => {
    expect(validateCategoryName("  Casa   y   hogar ")).toEqual({ ok: true, name: "Casa y hogar" });
  });

  it.each(["", "   ", "\t\n"])("rejects an empty name %j", (name) => {
    expect(validateCategoryName(name)).toEqual({ ok: false, error: "NAME_REQUIRED" });
  });

  it(`accepts a name of exactly ${MAX_CATEGORY_NAME_LENGTH} characters`, () => {
    const name = "a".repeat(MAX_CATEGORY_NAME_LENGTH);

    expect(validateCategoryName(name)).toEqual({ ok: true, name });
  });

  it(`rejects a name longer than ${MAX_CATEGORY_NAME_LENGTH} characters`, () => {
    expect(validateCategoryName("a".repeat(MAX_CATEGORY_NAME_LENGTH + 1))).toEqual({
      ok: false,
      error: "NAME_TOO_LONG",
    });
  });

  it("measures the length after normalizing whitespace", () => {
    const name = ` ${"a".repeat(MAX_CATEGORY_NAME_LENGTH)} `;

    expect(validateCategoryName(name).ok).toBe(true);
  });
});

describe("categoryNameKey (RF-10)", () => {
  it("is the same for names that differ only in casing and whitespace", () => {
    expect(categoryNameKey("  Streaming ")).toBe(categoryNameKey("STREAMING"));
    expect(categoryNameKey("Casa  y hogar")).toBe(categoryNameKey("casa y Hogar"));
  });

  it("differs for different names", () => {
    expect(categoryNameKey("Streaming")).not.toBe(categoryNameKey("Software"));
  });

  it("is lowercase and normalized", () => {
    expect(categoryNameKey("  Casa   Y   Hogar ")).toBe("casa y hogar");
  });
});
