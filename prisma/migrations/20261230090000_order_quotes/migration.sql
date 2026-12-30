-- Bảng tính giá hàng order từ Mỹ
CREATE TABLE "OrderQuote" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "priceUsd" DECIMAL(12,2) NOT NULL,
    "taxPct" DECIMAL(6,3) NOT NULL,
    "rate" DECIMAL(12,2) NOT NULL,
    "weightKg" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "shipPerKg" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "markupPct" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "userId" TEXT NOT NULL,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderQuote_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "OrderQuote_createdAt_idx" ON "OrderQuote"("createdAt");

ALTER TABLE "OrderQuote" ENABLE ROW LEVEL SECURITY;
