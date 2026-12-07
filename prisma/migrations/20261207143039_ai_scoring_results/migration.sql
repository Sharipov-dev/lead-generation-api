-- AlterTable
ALTER TABLE "run_candidates" ADD COLUMN     "ai_reasons" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "ai_score" INTEGER,
ADD COLUMN     "ai_verdict" TEXT;

-- AlterTable
ALTER TABLE "search_runs" ADD COLUMN     "ai_cost_usd" DECIMAL(10,4) NOT NULL DEFAULT 0,
ADD COLUMN     "ai_input_tokens" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "ai_model" TEXT,
ADD COLUMN     "ai_output_tokens" INTEGER NOT NULL DEFAULT 0;
