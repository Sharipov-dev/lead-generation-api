-- CreateEnum
CREATE TYPE "service_type" AS ENUM ('construction', 'trades', 'cleaning', 'supplies', 'pro', 'web', 'seo', 'ads', 'social', 'rep', 'crm', 'photo', 'other');

-- CreateEnum
CREATE TYPE "language" AS ENUM ('English', 'French', 'Other');

-- CreateEnum
CREATE TYPE "business_size" AS ENUM ('solo', 'small', 'medium');

-- CreateEnum
CREATE TYPE "outreach_channel" AS ENUM ('email', 'phone', 'dm');

-- CreateEnum
CREATE TYPE "exclusion_source" AS ENUM ('csv', 'manual');

-- CreateTable
CREATE TABLE "search_profiles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "website" TEXT,
    "filled_from_site" BOOLEAN NOT NULL DEFAULT false,
    "services" "service_type"[] DEFAULT ARRAY[]::"service_type"[],
    "other_service" TEXT,
    "offer" TEXT,
    "price" TEXT,
    "industries" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "past_clients" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "avoid" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "anywhere" BOOLEAN NOT NULL DEFAULT false,
    "areas" JSONB NOT NULL DEFAULT '[]',
    "languages" "language"[] DEFAULT ARRAY['English']::"language"[],
    "language_other" TEXT,
    "signals" JSONB NOT NULL DEFAULT '{}',
    "sizes" "business_size"[] DEFAULT ARRAY['small', 'medium']::"business_size"[],
    "no_chains" BOOLEAN NOT NULL DEFAULT true,
    "channels" "outreach_channel"[] DEFAULT ARRAY[]::"outreach_channel"[],
    "skip_list_file" TEXT,
    "current_step" INTEGER NOT NULL DEFAULT 1,
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "search_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exclusions" (
    "id" UUID NOT NULL,
    "search_profile_id" UUID NOT NULL,
    "name" TEXT,
    "domain" TEXT,
    "maps_url" TEXT,
    "source" "exclusion_source" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exclusions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "search_profiles_user_id_key" ON "search_profiles"("user_id");

-- CreateIndex
CREATE INDEX "exclusions_search_profile_id_created_at_idx" ON "exclusions"("search_profile_id", "created_at");

-- AddForeignKey
ALTER TABLE "search_profiles" ADD CONSTRAINT "search_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exclusions" ADD CONSTRAINT "exclusions_search_profile_id_fkey" FOREIGN KEY ("search_profile_id") REFERENCES "search_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Supabase: lock new tables out of the Data API (see the init migration).
ALTER TABLE "search_profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "exclusions" ENABLE ROW LEVEL SECURITY;
