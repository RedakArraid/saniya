ALTER TABLE "Order"
  ADD COLUMN "boxtalOrderId" TEXT,
  ADD COLUMN "boxtalOfferCode" TEXT,
  ADD COLUMN "boxtalLabelUrl" TEXT,
  ADD COLUMN "boxtalTrackingUrl" TEXT,
  ADD COLUMN "boxtalTrackingStatus" TEXT;

CREATE UNIQUE INDEX "Order_boxtalOrderId_key" ON "Order"("boxtalOrderId");
