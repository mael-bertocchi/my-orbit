-- UpdateData
UPDATE "budget_categories" SET "color_hex" = 7043728, "position" = (SELECT COALESCE(MAX("position"), 0) + 1 FROM "budget_categories") WHERE "id" = 'administrative';

-- UpdateData
UPDATE "budget_state" SET "revision" = "revision" + 1;
