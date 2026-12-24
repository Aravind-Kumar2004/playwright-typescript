ALTER TABLE "User"
ADD COLUMN "phone" TEXT,
ADD COLUMN "businessName" TEXT,
ADD COLUMN "businessAddress" TEXT,
ADD COLUMN "gstin" TEXT;

CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");
