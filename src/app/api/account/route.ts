import { deleteAccount } from "@/infrastructure/container";
import { clearedSessionCookie } from "../auth/session-cookie";
import { authenticate, unauthenticated } from "../authenticate";

/**
 * DELETE /api/account { password } (RF-16)
 * 204 con la cookie de sesión borrada · 400 { errors: ["INVALID_BODY"] }
 * · 403 { errors: ["INVALID_PASSWORD"] } · 401
 */
export async function DELETE(request: Request): Promise<Response> {
  const userId = await authenticate(request);
  if (!userId) return unauthenticated();

  const password = await readPassword(request);
  if (password === null) return Response.json({ errors: ["INVALID_BODY"] }, { status: 400 });

  const result = await deleteAccount({ userId, password });
  if (!result.ok) return Response.json({ errors: [result.error] }, { status: 403 });

  // Las sesiones se borraron con la cuenta; también se le pide al navegador olvidar la cookie.
  return new Response(null, { status: 204, headers: { "Set-Cookie": clearedSessionCookie() } });
}

/** RNF-04: el body tiene que ser un objeto con `password` de texto; si no, null. */
async function readPassword(request: Request): Promise<string | null> {
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;

  const { password } = body as Record<string, unknown>;
  return typeof password === "string" ? password : null;
}
