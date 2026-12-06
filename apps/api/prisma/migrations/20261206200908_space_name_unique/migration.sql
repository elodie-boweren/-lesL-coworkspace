/*
  Warnings:

  - A unique constraint covering the columns `[name]` on the table `spaces` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "recurrence_frequency" ADD VALUE 'DAILY';
ALTER TYPE "recurrence_frequency" ADD VALUE 'MONTHLY';

-- CreateIndex
CREATE UNIQUE INDEX "spaces_name_key" ON "spaces"("name");
