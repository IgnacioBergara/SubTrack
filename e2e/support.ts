import type { APIRequestContext } from "@playwright/test";

export const PASSWORD = "s3cret-pass";

/** Un email que ningún otro test usa, para no depender del orden ni limpiar la base. */
export function uniqueEmail(name = "ana"): string {
  return `${name}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

/** Crea una cuenta por la API, para los tests que no prueban el registro. */
export async function registerByApi(request: APIRequestContext, email: string): Promise<void> {
  const response = await request.post("/api/auth/register", {
    data: { email, password: PASSWORD },
  });
  if (response.status() !== 201) {
    throw new Error(`Could not register ${email}: ${response.status()}`);
  }
}
