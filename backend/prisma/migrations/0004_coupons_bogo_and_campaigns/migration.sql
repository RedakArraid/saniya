ALTER TYPE "PromoType" ADD VALUE IF NOT EXISTS 'SALE_PRICE';
ALTER TYPE "PromoType" ADD VALUE IF NOT EXISTS 'BUY_X_GET_Y';

CREATE TYPE "PromoScope" AS ENUM ('ALL', 'RANGE', 'PRODUCTS');
CREATE TYPE "CampaignAudience" AS ENUM ('ALL', 'NEWSLETTER', 'CUSTOMERS');
CREATE TYPE "CampaignStatus" AS ENUM ('DRAFT', 'SENT');

ALTER TABLE "PromoCode"
  ADD COLUMN "buyQuantity" INTEGER,
  ADD COLUMN "getQuantity" INTEGER,
  ADD COLUMN "scope" "PromoScope" NOT NULL DEFAULT 'ALL',
  ADD COLUMN "rangeId" TEXT,
  ADD COLUMN "productIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "isAutoApply" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "showBanner" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "maxUsesPerCustomer" INTEGER;

ALTER TABLE "PromoCode"
  ADD CONSTRAINT "PromoCode_rangeId_fkey"
  FOREIGN KEY ("rangeId") REFERENCES "Range"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "MarketingCampaign" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "headline" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "ctaLabel" TEXT NOT NULL DEFAULT 'Découvrir la boutique',
  "ctaUrl" TEXT NOT NULL DEFAULT '/boutique',
  "promoCode" TEXT,
  "audience" "CampaignAudience" NOT NULL DEFAULT 'ALL',
  "status" "CampaignStatus" NOT NULL DEFAULT 'DRAFT',
  "sentCount" INTEGER NOT NULL DEFAULT 0,
  "sentAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "MarketingCampaign_pkey" PRIMARY KEY ("id")
);
