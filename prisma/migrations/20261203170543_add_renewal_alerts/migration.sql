-- AlterTable
ALTER TABLE "users" ADD COLUMN     "alert_days_before" INTEGER NOT NULL DEFAULT 3;

-- RN-09: N va de 1 a 30. Prisma no modela CHECK; se agrega a mano.
ALTER TABLE "users" ADD CONSTRAINT "users_alert_days_before_range" CHECK ("alert_days_before" BETWEEN 1 AND 30);

-- CreateTable
CREATE TABLE "renewal_alerts" (
    "id" TEXT NOT NULL,
    "subscription_id" TEXT NOT NULL,
    "renewal_date" DATE NOT NULL,
    "claimed_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "renewal_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "renewal_alerts_subscription_id_renewal_date_key" ON "renewal_alerts"("subscription_id", "renewal_date");

-- AddForeignKey
ALTER TABLE "renewal_alerts" ADD CONSTRAINT "renewal_alerts_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "subscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
