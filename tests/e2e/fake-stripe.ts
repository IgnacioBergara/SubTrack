import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import Stripe from "stripe";

/**
 * Doble local de Stripe para los E2E (ADR 0012). Imita lo justo de la API y del checkout
 * alojado: crea sesiones de checkout, muestra una página de pago de prueba y, al pagar,
 * manda a la app el webhook `checkout.session.completed` firmado con el secreto de test.
 * Así el E2E recorre el adaptador real, la firma real y la ruta real del webhook, sin red
 * ni credenciales.
 */
export interface FakeStripeConfig {
  port: number;
  /** Clave que la app tiene que mandar, como la API real. */
  secretKey: string;
  /** Secreto con el que se firman los webhooks; el mismo que conoce la app. */
  webhookSecret: string;
  /** URL del endpoint de webhooks de la app. */
  webhookUrl: string;
}

interface CheckoutSession {
  id: string;
  userId: string;
  successUrl: string;
  cancelUrl: string;
}

export function startFakeStripe(config: FakeStripeConfig): Promise<Server> {
  const baseUrl = `http://localhost:${config.port}`;
  const sessions = new Map<string, CheckoutSession>();
  // Solo para firmar: nunca hace pedidos.
  const signer = new Stripe(config.secretKey);
  let nextId = 1;

  async function handle(request: IncomingMessage, response: ServerResponse) {
    const url = new URL(request.url ?? "/", baseUrl);
    const body = new URLSearchParams(await readBody(request));

    // API: la usa el adaptador de Stripe desde el servidor de la app.
    if (url.pathname.startsWith("/v1/")) {
      if (request.headers.authorization !== `Bearer ${config.secretKey}`) {
        return sendJson(response, 401, { error: { type: "invalid_request_error" } });
      }

      if (request.method === "POST" && url.pathname === "/v1/checkout/sessions") {
        const session: CheckoutSession = {
          id: `cs_fake_${nextId++}`,
          userId: body.get("client_reference_id") ?? "",
          successUrl: body.get("success_url") ?? "",
          cancelUrl: body.get("cancel_url") ?? "",
        };
        sessions.set(session.id, session);
        return sendJson(response, 200, {
          id: session.id,
          object: "checkout.session",
          url: `${baseUrl}/pay/${session.id}`,
        });
      }

      const cancelled = /^\/v1\/subscriptions\/([^/]+)$/.exec(url.pathname);
      if (request.method === "DELETE" && cancelled) {
        return sendJson(response, 200, {
          id: cancelled[1],
          object: "subscription",
          status: "canceled",
        });
      }

      return sendJson(response, 404, { error: { type: "invalid_request_error" } });
    }

    // Checkout alojado: lo ve el navegador del usuario.
    const paid = /^\/pay\/([^/]+)$/.exec(url.pathname);
    const session = paid ? sessions.get(paid[1] ?? "") : undefined;
    if (!session) return sendHtml(response, 404, "<h1>Sesión de checkout desconocida</h1>");

    if (request.method === "GET") return sendHtml(response, 200, checkoutPage(session));

    // Pagar: Stripe avisa por webhook y después devuelve al usuario a la app.
    const payload = JSON.stringify(completedCheckout(session, `sub_fake_${nextId++}`));
    const delivered = await fetch(config.webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Stripe-Signature": signer.webhooks.generateTestHeaderString({
          payload,
          secret: config.webhookSecret,
        }),
      },
      body: payload,
    });
    if (!delivered.ok) {
      return sendHtml(response, 502, `<h1>La app rechazó el webhook: ${delivered.status}</h1>`);
    }
    response.writeHead(303, { Location: session.successUrl }).end();
  }

  const server = createServer((request, response) => {
    handle(request, response).catch((error: unknown) => {
      response.writeHead(500).end(String(error));
    });
  });
  return new Promise((resolve) => server.listen(config.port, () => resolve(server)));
}

function completedCheckout(session: CheckoutSession, subscriptionId: string) {
  return {
    id: `evt_${session.id}`,
    object: "event",
    type: "checkout.session.completed",
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: session.id,
        object: "checkout.session",
        mode: "subscription",
        payment_status: "paid",
        client_reference_id: session.userId,
        subscription: subscriptionId,
      },
    },
  };
}

function checkoutPage(session: CheckoutSession): string {
  return `<!doctype html>
<html lang="es">
  <head><meta charset="utf-8"><title>Pago de prueba</title></head>
  <body>
    <main>
      <h1>Pago de prueba (Stripe simulado)</h1>
      <p>SubTrack Pro. Ningún pago es real.</p>
      <form method="post" action="/pay/${session.id}">
        <button type="submit">Pagar</button>
      </form>
      <a href="${session.cancelUrl}">Volver sin pagar</a>
    </main>
  </body>
</html>`;
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk: Buffer) => (body += chunk.toString()));
    request.on("end", () => resolve(body));
    request.on("error", reject);
  });
}

function sendJson(response: ServerResponse, status: number, body: object) {
  response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
}

function sendHtml(response: ServerResponse, status: number, html: string) {
  response.writeHead(status, { "Content-Type": "text/html; charset=utf-8" }).end(html);
}
