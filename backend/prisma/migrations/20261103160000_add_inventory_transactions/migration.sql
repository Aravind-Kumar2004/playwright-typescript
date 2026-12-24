CREATE TYPE "InventoryAdjustmentType" AS ENUM ('ADD', 'REMOVE', 'SET');

CREATE TABLE "InventoryTransaction" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "adjustmentType" "InventoryAdjustmentType" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "previousStock" INTEGER NOT NULL,
    "newStock" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InventoryTransaction_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "InventoryTransaction_productId_createdAt_idx"
ON "InventoryTransaction"("productId", "createdAt");

CREATE INDEX "InventoryTransaction_createdBy_createdAt_idx"
ON "InventoryTransaction"("createdBy", "createdAt");

ALTER TABLE "InventoryTransaction"
ADD CONSTRAINT "InventoryTransaction_productId_fkey"
FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "InventoryTransaction"
ADD CONSTRAINT "InventoryTransaction_createdBy_fkey"
FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "InventoryTransaction"
ADD CONSTRAINT "InventoryTransaction_stock_values_check"
CHECK ("quantity" >= 0 AND "previousStock" >= 0 AND "newStock" >= 0);

ALTER TABLE "InventoryTransaction"
ADD CONSTRAINT "InventoryTransaction_quantity_reason_check"
CHECK (("adjustmentType" = 'SET' OR "quantity" > 0) AND char_length("reason") BETWEEN 3 AND 500);

ALTER TABLE "InventoryTransaction"
ADD CONSTRAINT "InventoryTransaction_stock_transition_check"
CHECK (
  ("adjustmentType" = 'ADD' AND "newStock" = "previousStock" + "quantity") OR
  ("adjustmentType" = 'REMOVE' AND "quantity" <= "previousStock" AND "newStock" = "previousStock" - "quantity") OR
  ("adjustmentType" = 'SET' AND "newStock" = "quantity")
);
