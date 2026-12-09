-- CreateTable
CREATE TABLE "places_monthly_usage" (
    "month" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "requests" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "places_monthly_usage_pkey" PRIMARY KEY ("month","sku")
);
