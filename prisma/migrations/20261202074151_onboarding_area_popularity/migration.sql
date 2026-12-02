-- CreateEnum
CREATE TYPE "popularity_level" AS ENUM ('low', 'medium', 'high');

-- Profiles finished with "anywhere" and no concrete area go back to step 3
UPDATE "search_profiles"
SET "completed_at" = NULL, "current_step" = LEAST("current_step", 3)
WHERE "anywhere" = true AND jsonb_array_length("areas") = 0;

-- AlterTable
ALTER TABLE "search_profiles" DROP COLUMN "anywhere",
DROP COLUMN "sizes",
ADD COLUMN     "popularity" "popularity_level"[] DEFAULT ARRAY['low', 'medium', 'high']::"popularity_level"[];

-- DropEnum
DROP TYPE "business_size";
