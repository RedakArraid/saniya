ALTER TABLE "Product"
  ADD COLUMN "salePriceCents" INTEGER,
  ADD COLUMN "showUnitPrice" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "ProductVariant" (
  "id" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "optionType" TEXT NOT NULL DEFAULT 'Taille',
  "optionValue" TEXT NOT NULL,
  "colorHex" TEXT,
  "sku" TEXT,
  "priceCents" INTEGER NOT NULL,
  "salePriceCents" INTEGER,
  "volumeMl" INTEGER,
  "stock" INTEGER NOT NULL DEFAULT 0,
  "imageUrl" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "position" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "ProductVariant_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ProductVariant_productId_position_idx" ON "ProductVariant"("productId", "position");

ALTER TABLE "ProductVariant"
  ADD CONSTRAINT "ProductVariant_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

DROP INDEX IF EXISTS "CartItem_cartId_productId_key";

ALTER TABLE "CartItem"
  ADD COLUMN "variantId" TEXT;

CREATE INDEX "CartItem_cartId_productId_idx" ON "CartItem"("cartId", "productId");

CREATE UNIQUE INDEX "CartItem_cartId_productId_variantId_key"
  ON "CartItem"("cartId", "productId", COALESCE("variantId", ''));

ALTER TABLE "CartItem"
  ADD CONSTRAINT "CartItem_variantId_fkey"
  FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "OrderItem"
  ADD COLUMN "variantId" TEXT,
  ADD COLUMN "variantName" TEXT;

ALTER TABLE "OrderItem"
  ADD CONSTRAINT "OrderItem_variantId_fkey"
  FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
