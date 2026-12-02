-- UI uses space cards, not an interactive floor plan
ALTER TABLE "spaces" DROP COLUMN IF EXISTS "floor_plan_key";
ALTER TABLE "spaces" DROP COLUMN IF EXISTS "pos_x";
ALTER TABLE "spaces" DROP COLUMN IF EXISTS "pos_y";
