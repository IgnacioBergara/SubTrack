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
    ["NAME_REQUIRED", "Poné un nombre."],
    ["AMOUNT_INVALID", "Escribí el importe como un número, por ejemplo 10,99."],
    ["AMOUNT_NOT_POSITIVE", "El importe tiene que ser mayor que 0."],
    ["AMOUNT_NOT_INTEGER", "El importe admite hasta dos decimales."],
    ["CYCLE_INVALID", "Elegí un ciclo de cobro."],
    ["START_DATE_INVALID", "La fecha de inicio no es válida."],
    ["CURRENCY_INVALID", "La moneda tiene que ser un código de 3 letras, como USD."],
    ["NOT_FOUND", "Esa suscripción ya no existe."],
    ["INVALID_TRANSITION", "Esa acción no se puede hacer con el estado actual de la suscripción."],
    ["ALERT_DAYS_INVALID", "Elegí un número entero de días entre 1 y 30."],
    ["INVALID_PASSWORD", "La contraseña no es correcta."],
    ["NAME_TOO_LONG", "El nombre admite hasta 40 caracteres."],
    ["NAME_TAKEN", "Ya tenés una categoría con ese nombre."],
    ["CATEGORY_IN_USE", "Esa categoría tiene suscripciones. Sacáselas antes de borrarla."],
    ["CATEGORY_NOT_FOUND", "Esa categoría ya no existe."],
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

  it("shows the upgrade message of a plan limit as the server wrote it (RF-12)", () => {
    const body = {
      errors: ["FREE_PLAN_LIMIT_REACHED"],
      upgrade: { plan: "pro", message: "El plan Free permite hasta 5 suscripciones activas." },
    };

    expect(errorMessagesFrom(body)).toEqual([
      "El plan Free permite hasta 5 suscripciones activas.",
    ]);
  });

  it("ignores an upgrade without a text message", () => {
    expect(errorMessagesFrom({ errors: ["EMAIL_TAKEN"], upgrade: { message: 5 } })).toEqual([
      "Ya existe una cuenta con ese email.",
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
