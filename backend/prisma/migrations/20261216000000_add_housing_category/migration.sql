-- InsertData
INSERT INTO "budget_categories" ("id", "name", "symbol", "color_hex", "monthly_limit", "position", "created_at", "updated_at")
SELECT 'housing', 'Housing', 'house', 13142362, 0, COALESCE(MAX("position"), 0) + 1, NOW(), NOW() FROM "budget_categories" HAVING COUNT(*) > 0
ON CONFLICT ("id") DO NOTHING;

-- UpdateData
UPDATE "budget_categories" SET "position" = (SELECT COALESCE(MAX("position"), 0) + 1 FROM "budget_categories") WHERE "id" = 'administrative';

-- UpdateData
UPDATE "budget_state" SET "revision" = "revision" + 1;
