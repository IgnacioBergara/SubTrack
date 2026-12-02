import { makeChangeSubscriptionStatus } from "@/application/change-subscription-status";
import { makeCreateCategory } from "@/application/create-category";
import { makeCreateSubscription } from "@/application/create-subscription";
import { makeDeleteCategory } from "@/application/delete-category";
import { makeDeleteSubscription } from "@/application/delete-subscription";
import { makeGetExpenseDashboard } from "@/application/get-expense-dashboard";
import { makeGetSessionUser } from "@/application/get-session-user";
import { makeListCategories } from "@/application/list-categories";
import { makeListSubscriptions } from "@/application/list-subscriptions";
import { makeLogin } from "@/application/login";
import { makeLogout } from "@/application/logout";
import { makeRegisterUser } from "@/application/register-user";
import { makeRenameCategory } from "@/application/rename-category";
import { makeUpdateSubscription } from "@/application/update-subscription";
import { BcryptPasswordHasher } from "./bcrypt-password-hasher";
import { CryptoSessionTokens } from "./crypto-session-tokens";
import { prisma } from "./prisma/client";
import { PrismaCategoryRepository } from "./prisma-category-repository";
import { PrismaSessionRepository } from "./prisma-session-repository";
import { PrismaSubscriptionRepository } from "./prisma-subscription-repository";
import { PrismaUserRepository } from "./prisma-user-repository";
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
export const createCategory = makeCreateCategory({ categories });
export const listCategories = makeListCategories({ categories });
export const renameCategory = makeRenameCategory({ categories });
export const deleteCategory = makeDeleteCategory({ categories });
export const getExpenseDashboard = makeGetExpenseDashboard({ subscriptions, categories });
