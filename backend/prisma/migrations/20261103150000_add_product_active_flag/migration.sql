ALTER TABLE "Product"
ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX "Product_isActive_categoryId_idx" ON "Product"("isActive", "categoryId");
