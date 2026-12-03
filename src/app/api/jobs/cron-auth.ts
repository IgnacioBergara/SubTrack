import { createHash, timingSafeEqual } from "node:crypto";

/** Respuesta para un pedido a un job sin el secreto del cron. */
export function unauthorized(): Response {
  return Response.json({ errors: ["UNAUTHORIZED"] }, { status: 401 });
}

/**
 * RNF-04: true solo si el pedido trae `Authorization: Bearer <CRON_SECRET>`. Sin CRON_SECRET
 * configurado, nadie pasa. Se comparan los hashes en tiempo constante: así ni el contenido
 * ni el largo del secreto se filtran por cuánto tarda la respuesta.
 */
export function isCronAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization");
  if (!secret || !header) return false;

  return timingSafeEqual(sha256(header), sha256(`Bearer ${secret}`));
}

function sha256(text: string): Buffer {
  return createHash("sha256").update(text).digest();
}
