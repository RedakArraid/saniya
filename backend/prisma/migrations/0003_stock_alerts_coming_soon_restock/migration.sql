ALTER TABLE "StoreSettings"
  ADD COLUMN "lowStockThreshold" INTEGER NOT NULL DEFAULT 5;

ALTER TABLE "Product"
  ADD COLUMN "lowStockThreshold" INTEGER,
  ADD COLUMN "isComingSoon" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "RestockRequest" (
  "id" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "customerName" TEXT,
  "notifiedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "RestockRequest_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RestockRequest_productId_email_key" ON "RestockRequest"("productId", "email");
CREATE INDEX "RestockRequest_productId_notifiedAt_idx" ON "RestockRequest"("productId", "notifiedAt");

ALTER TABLE "RestockRequest"
  ADD CONSTRAINT "RestockRequest_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
