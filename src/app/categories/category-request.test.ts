import { describe, expect, it } from "vitest";
import { FALLBACK_MESSAGE } from "../_ui/error-messages";
import { categoryFailure } from "./category-request";

describe("categoryFailure (RF-10)", () => {
  it("explains the error codes of the response", async () => {
    const response = Response.json({ errors: ["NAME_TAKEN"] }, { status: 409 });

    expect(await categoryFailure(response)).toEqual({
      errors: ["Ya tenés una categoría con ese nombre."],
      upgrade: false,
    });
  });

  it("speaks of a category, not a subscription, on a 404", async () => {
    const response = Response.json({ errors: ["NOT_FOUND"] }, { status: 404 });

    expect(await categoryFailure(response)).toEqual({
      errors: ["Esa categoría ya no existe."],
      upgrade: false,
    });
  });

  it("adds the link to the Pro plan on a 403 (RF-12)", async () => {
    const response = Response.json(
      { errors: ["CATEGORIES_REQUIRE_PRO"], upgrade: { plan: "pro", message: "Pasate a Pro." } },
      { status: 403 },
    );

    expect(await categoryFailure(response)).toEqual({ errors: ["Pasate a Pro."], upgrade: true });
  });

  it("falls back to the generic message for a body that is not JSON", async () => {
    const response = new Response("oops", { status: 500 });

    expect(await categoryFailure(response)).toEqual({
      errors: [FALLBACK_MESSAGE],
      upgrade: false,
    });
  });
});
