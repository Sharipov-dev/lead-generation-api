-- CreateEnum
CREATE TYPE "cell_status" AS ENUM ('complete', 'split', 'dense');

-- CreateEnum
CREATE TYPE "place_data_tier" AS ENUM ('ids', 'enterprise');

-- CreateEnum
CREATE TYPE "owner_place_status" AS ENUM ('shown', 'excluded', 'lead');

-- CreateEnum
CREATE TYPE "search_run_status" AS ENUM ('queued', 'running', 'done', 'exhausted', 'failed');

-- CreateEnum
CREATE TYPE "site_fetch_status" AS ENUM ('ok', 'thin', 'unreachable', 'blocked', 'disallowed');

-- CreateTable
CREATE TABLE "search_cells" (
    "query_key" TEXT NOT NULL,
    "quadkey" TEXT NOT NULL,
    "status" "cell_status" NOT NULL,
    "place_count" INTEGER NOT NULL,
    "swept_at" TIMESTAMP(3) NOT NULL,
    "lease_until" TIMESTAMP(3),
    "lease_owner" TEXT,

    CONSTRAINT "search_cells_pkey" PRIMARY KEY ("query_key","quadkey")
);

-- CreateTable
CREATE TABLE "cell_places" (
    "query_key" TEXT NOT NULL,
    "quadkey" TEXT NOT NULL,
    "place_id" TEXT NOT NULL,
    "first_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cell_places_pkey" PRIMARY KEY ("query_key","quadkey","place_id")
);

-- CreateTable
CREATE TABLE "places" (
    "id" TEXT NOT NULL,
    "data_tier" "place_data_tier" NOT NULL DEFAULT 'ids',
    "name" TEXT,
    "address" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "types" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "primary_type" TEXT,
    "business_status" TEXT,
    "phone" TEXT,
    "website" TEXT,
    "domain" TEXT,
    "rating" DOUBLE PRECISION,
    "user_rating_count" INTEGER,
    "maps_uri" TEXT,
    "fetched_at" TIMESTAMP(3),
    "times_shown" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "places_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "owner_places" (
    "owner_id" UUID NOT NULL,
    "place_id" TEXT NOT NULL,
    "status" "owner_place_status" NOT NULL DEFAULT 'shown',
    "run_id" UUID,
    "primary" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "owner_places_pkey" PRIMARY KEY ("owner_id","place_id")
);

-- CreateTable
CREATE TABLE "search_runs" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "status" "search_run_status" NOT NULL DEFAULT 'queued',
    "requested" INTEGER NOT NULL,
    "delivered" INTEGER NOT NULL DEFAULT 0,
    "progress" JSONB NOT NULL DEFAULT '{}',
    "cost_usd" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),

    CONSTRAINT "search_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "run_candidates" (
    "run_id" UUID NOT NULL,
    "place_id" TEXT NOT NULL,
    "reject_reason" TEXT,
    "score" DOUBLE PRECISION,
    "rank" DOUBLE PRECISION,

    CONSTRAINT "run_candidates_pkey" PRIMARY KEY ("run_id","place_id")
);

-- CreateTable
CREATE TABLE "place_quotas" (
    "user_id" UUID NOT NULL,
    "monthly_limit" INTEGER NOT NULL DEFAULT 100,
    "used" INTEGER NOT NULL DEFAULT 0,
    "period_start" DATE NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "place_quotas_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "site_analyses" (
    "domain" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "status" "site_fetch_status" NOT NULL,
    "http_status" INTEGER,
    "pages" JSONB NOT NULL DEFAULT '[]',
    "platform" TEXT,
    "emails" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "socials" JSONB NOT NULL DEFAULT '{}',
    "booking_tools" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "ad_pixels" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "has_video" BOOLEAN NOT NULL DEFAULT false,
    "mobile_ready" BOOLEAN,
    "footer_year" INTEGER,
    "text" TEXT,
    "text_tokens" INTEGER,
    "analyzed_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "site_analyses_pkey" PRIMARY KEY ("domain")
);

-- CreateIndex
CREATE INDEX "cell_places_place_id_idx" ON "cell_places"("place_id");

-- CreateIndex
CREATE INDEX "places_domain_idx" ON "places"("domain");

-- CreateIndex
CREATE INDEX "places_phone_idx" ON "places"("phone");

-- CreateIndex
CREATE INDEX "owner_places_owner_id_created_at_idx" ON "owner_places"("owner_id", "created_at");

-- CreateIndex
CREATE INDEX "owner_places_run_id_idx" ON "owner_places"("run_id");

-- CreateIndex
CREATE INDEX "search_runs_owner_id_created_at_idx" ON "search_runs"("owner_id", "created_at");

-- AddForeignKey
ALTER TABLE "owner_places" ADD CONSTRAINT "owner_places_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "owner_places" ADD CONSTRAINT "owner_places_place_id_fkey" FOREIGN KEY ("place_id") REFERENCES "places"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "owner_places" ADD CONSTRAINT "owner_places_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "search_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_runs" ADD CONSTRAINT "search_runs_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "run_candidates" ADD CONSTRAINT "run_candidates_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "search_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "place_quotas" ADD CONSTRAINT "place_quotas_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
