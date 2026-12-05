import { makeGetAlertSettings, makeUpdateAlertSettings } from "@/application/alert-settings";
import { makeChangeSubscriptionStatus } from "@/application/change-subscription-status";
import { makeCreateCategory } from "@/application/create-category";
import { makeCreateSubscription } from "@/application/create-subscription";
import { makeDeleteAccount } from "@/application/delete-account";
import { makeDeleteCategory } from "@/application/delete-category";
import { makeDeleteSubscription } from "@/application/delete-subscription";
import { makeExportSubscriptions } from "@/application/export-subscriptions";
import { makeGetExpenseDashboard } from "@/application/get-expense-dashboard";
import { makeGetAccount } from "@/application/get-account";
import { makeGetPlan } from "@/application/get-plan";
import { makeGetSessionUser } from "@/application/get-session-user";
import { makeListCategories } from "@/application/list-categories";
import { makeListSubscriptions } from "@/application/list-subscriptions";
import { makeLogin } from "@/application/login";
import { makeLogout } from "@/application/logout";
import { makeRegisterUser } from "@/application/register-user";
import { makeRenameCategory } from "@/application/rename-category";
import { makeSendRenewalAlerts } from "@/application/send-renewal-alerts";
import { makeUpdateSubscription } from "@/application/update-subscription";
import Stripe from "stripe";
import { makeHandleBillingWebhook } from "@/application/handle-billing-webhook";
import type { PaymentGateway } from "@/application/ports/payment-gateway";
import { makeStartCheckout } from "@/application/start-checkout";
import { BcryptPasswordHasher } from "./bcrypt-password-hasher";
import { CryptoSessionTokens } from "./crypto-session-tokens";
import { LogEmailSender } from "./log-email-sender";
import { prisma } from "./prisma/client";
import { PrismaCategoryRepository } from "./prisma-category-repository";
import { PrismaRenewalAlertRepository } from "./prisma-renewal-alert-repository";
import { PrismaSessionRepository } from "./prisma-session-repository";
import { PrismaSubscriptionRepository } from "./prisma-subscription-repository";
import { PrismaUserRepository } from "./prisma-user-repository";
import { stripeApiOptions } from "./stripe-api-base";
import { StripePaymentGateway } from "./stripe-payment-gateway";
import { SystemClock } from "./system-clock";

/**
 * Composition root: el único lugar donde los casos de uso se conectan con las
 * implementaciones reales. Los route handlers importan de acá, nunca de los adaptadores.
 */
const users = new PrismaUserRepository(prisma);
const hasher = new BcryptPasswordHasher();
const sessions = new PrismaSessionRepository(prisma);
const tokens = new CryptoSessionTokens();
const clock = new SystemClock();
const subscriptions = new PrismaSubscriptionRepository(prisma);
const categories = new PrismaCategoryRepository(prisma);
const alerts = new PrismaRenewalAlertRepository(prisma);
const email = new LogEmailSender();

/**
 * Stripe se arma recién en el primer uso: así el build y las rutas que no cobran no
 * necesitan las variables de Stripe, y si faltan, el error dice cuál.
 */
let stripeGateway: StripePaymentGateway | undefined;
function stripePayments(): StripePaymentGateway {
  stripeGateway ??= new StripePaymentGateway(
    new Stripe(requiredEnv("STRIPE_SECRET_KEY"), {
      // El fetch global se busca en cada pedido; los tests de integración lo reemplazan.
      httpClient: Stripe.createFetchHttpClient((input, init) => fetch(input, init)),
      // Solo en los E2E: apunta el SDK al doble local de Stripe (ADR 0012).
      ...stripeApiOptions(process.env.STRIPE_API_BASE_URL),
    }),
    {
      webhookSecret: requiredEnv("STRIPE_WEBHOOK_SECRET"),
      priceId: requiredEnv("STRIPE_PRICE_ID"),
      appUrl: requiredEnv("APP_URL"),
    },
  );
  return stripeGateway;
}
const payments: PaymentGateway = {
  createCheckout: (request) => stripePayments().createCheckout(request),
  parseWebhook: (payload, signature) => stripePayments().parseWebhook(payload, signature),
  cancelSubscription: (gatewaySubscriptionId) =>
    stripePayments().cancelSubscription(gatewaySubscriptionId),
};

/** RNF-04: los secretos vienen solo de variables de entorno. */
function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

export const registerUser = makeRegisterUser({ users, hasher });
export const login = makeLogin({ users, hasher, sessions, tokens, clock });
export const logout = makeLogout({ sessions, tokens });
export const getSessionUser = makeGetSessionUser({ sessions, tokens, clock });
export const createSubscription = makeCreateSubscription({
  subscriptions,
  categories,
  users,
  clock,
});
export const listSubscriptions = makeListSubscriptions({ subscriptions, clock });
export const exportSubscriptions = makeExportSubscriptions({ subscriptions, categories, clock });
export const updateSubscription = makeUpdateSubscription({
  subscriptions,
  categories,
  users,
  clock,
});
export const deleteSubscription = makeDeleteSubscription({ subscriptions });
export const changeSubscriptionStatus = makeChangeSubscriptionStatus({
  subscriptions,
  users,
  clock,
});
export const createCategory = makeCreateCategory({ categories, users });
export const listCategories = makeListCategories({ categories });
export const renameCategory = makeRenameCategory({ categories, users });
export const deleteCategory = makeDeleteCategory({ categories });
export const getExpenseDashboard = makeGetExpenseDashboard({ subscriptions, categories });
export const getPlan = makeGetPlan({ users });
export const getAccount = makeGetAccount({ users });
export const startCheckout = makeStartCheckout({ users, payments });
export const handleBillingWebhook = makeHandleBillingWebhook({ payments, users });
export const sendRenewalAlerts = makeSendRenewalAlerts({
  users,
  subscriptions,
  alerts,
  email,
  clock,
});
export const getAlertSettings = makeGetAlertSettings({ users });
export const updateAlertSettings = makeUpdateAlertSettings({ users });
export const deleteAccount = makeDeleteAccount({ users, hasher, payments });
