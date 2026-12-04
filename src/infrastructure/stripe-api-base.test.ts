import { describe, expect, it } from "vitest";
import { stripeApiOptions } from "./stripe-api-base";

describe("stripeApiOptions (RF-13)", () => {
  it.each([undefined, ""])("keeps the real Stripe API when the base URL is %j", (baseUrl) => {
    expect(stripeApiOptions(baseUrl)).toEqual({});
  });

  it("points the SDK to a local Stripe double over http", () => {
    expect(stripeApiOptions("http://localhost:3101")).toEqual({
      protocol: "http",
      host: "localhost",
      port: 3101,
    });
  });

  it("uses the default https port when the URL has none", () => {
    expect(stripeApiOptions("https://stripe-double.test")).toEqual({
      protocol: "https",
      host: "stripe-double.test",
      port: 443,
    });
  });

  it.each(["not a url", "ftp://localhost:21", "http://localhost:3101/v1"])(
    "rejects %j with a message that names the variable",
    (baseUrl) => {
      expect(() => stripeApiOptions(baseUrl)).toThrow("STRIPE_API_BASE_URL");
    },
  );
});
