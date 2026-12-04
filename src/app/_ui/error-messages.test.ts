import { describe, expect, it } from "vitest";
import { errorMessage, errorMessagesFrom, FALLBACK_MESSAGE } from "./error-messages";

describe("errorMessage", () => {
  it.each([
    ["EMAIL_INVALID", "El email no es válido."],
    ["PASSWORD_TOO_SHORT", "La contraseña debe tener al menos 8 caracteres."],
    ["PASSWORD_TOO_LONG", "La contraseña es demasiado larga."],
    ["EMAIL_TAKEN", "Ya existe una cuenta con ese email."],
    ["INVALID_CREDENTIALS", "Email o contraseña incorrectos."],
    ["INVALID_BODY", "Revisá los datos del formulario."],
    ["UNAUTHENTICATED", "Tu sesión venció. Volvé a iniciar sesión."],
  ])("explains %s in Spanish", (code, message) => {
    expect(errorMessage(code)).toBe(message);
  });

  it("falls back to a generic message for an unknown code, without showing it", () => {
    expect(errorMessage("SOMETHING_NEW")).toBe(FALLBACK_MESSAGE);
  });

  it("does not treat inherited object keys as known codes", () => {
    expect(errorMessage("toString")).toBe(FALLBACK_MESSAGE);
  });
});

describe("errorMessagesFrom", () => {
  it("explains every error of an API response, in order", () => {
    expect(errorMessagesFrom({ errors: ["EMAIL_INVALID", "PASSWORD_TOO_SHORT"] })).toEqual([
      "El email no es válido.",
      "La contraseña debe tener al menos 8 caracteres.",
    ]);
  });

  it("repeats a message only once", () => {
    expect(errorMessagesFrom({ errors: ["NOPE", "ALSO_NOPE"] })).toEqual([FALLBACK_MESSAGE]);
  });

  it.each<{ input: string; body: unknown }>([
    { input: "no body", body: null },
    { input: "a body without errors", body: { ok: true } },
    { input: "errors that are not a list", body: { errors: "EMAIL_TAKEN" } },
    { input: "an empty list", body: { errors: [] } },
    { input: "codes that are not text", body: { errors: [42] } },
  ])("falls back to the generic message for $input", ({ body }) => {
    expect(errorMessagesFrom(body)).toEqual([FALLBACK_MESSAGE]);
  });
});
