import { exportSubscriptions } from "@/infrastructure/container";
import { authenticate, unauthenticated } from "../../authenticate";

/** Marca de orden de bytes UTF-8: sin ella, Excel abre el archivo en otra codificación. */
const UTF8_BOM = "﻿";

/**
 * GET /api/subscriptions/export (RF-15)
 * 200 text/csv como archivo adjunto · 401
 */
export async function GET(request: Request): Promise<Response> {
  const userId = await authenticate(request);
  if (!userId) return unauthenticated();

  const { filename, csv } = await exportSubscriptions({ userId });
  return new Response(UTF8_BOM + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      // Datos personales: que ningún proxy ni el navegador guarden una copia.
      "Cache-Control": "no-store",
    },
  });
}
