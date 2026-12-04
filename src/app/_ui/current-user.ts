import { cookies } from "next/headers";
import { getSessionUser } from "@/infrastructure/container";
import { SESSION_COOKIE } from "../api/auth/session-cookie";

/**
 * RF-05: id del usuario de la sesión, para las páginas. Igual que `authenticate` en la API,
 * la única fuente es la cookie de sesión.
 */
export async function currentUserId(): Promise<string | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await getSessionUser(token);
  return session.ok ? session.userId : null;
}
