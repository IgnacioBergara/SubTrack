import { getSessionUser } from "@/infrastructure/container";
import { readSessionToken } from "./auth/session-cookie";

/** Respuesta para cualquier endpoint protegido sin una sesión vigente. */
export function unauthenticated(): Response {
  return Response.json({ errors: ["UNAUTHENTICATED"] }, { status: 401 });
}

/**
 * RF-05 / RN-08: id del usuario de la sesión de la request, o null si no hay una vigente.
 * Es la única fuente del usuario en los endpoints protegidos: nunca se toma del body.
 */
export async function authenticate(request: Request): Promise<string | null> {
  const token = readSessionToken(request);
  if (!token) return null;

  const session = await getSessionUser(token);
  return session.ok ? session.userId : null;
}
