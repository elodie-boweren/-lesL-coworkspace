-- Equipment as catalog entity + N-N with spaces

CREATE TABLE "equipment" (
    "id" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "equipment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "equipment_label_key" ON "equipment"("label");

-- Recreate join table with equipment_id (was VARCHAR label)
DROP TABLE IF EXISTS "space_equipment";

CREATE TABLE "space_equipment" (
    "space_id" UUID NOT NULL,
    "equipment_id" UUID NOT NULL,

    CONSTRAINT "space_equipment_pkey" PRIMARY KEY ("space_id","equipment_id")
);

ALTER TABLE "space_equipment" ADD CONSTRAINT "space_equipment_space_id_fkey"
  FOREIGN KEY ("space_id") REFERENCES "spaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "space_equipment" ADD CONSTRAINT "space_equipment_equipment_id_fkey"
  FOREIGN KEY ("equipment_id") REFERENCES "equipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
