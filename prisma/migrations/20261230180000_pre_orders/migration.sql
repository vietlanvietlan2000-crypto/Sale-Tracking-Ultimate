-- CreateEnum
CREATE TYPE "PreOrderStatus" AS ENUM ('OPEN', 'DONE', 'CANCELLED');

-- AlterTable
ALTER TABLE "Product" ADD COLUMN "fromQuote" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "OrderQuote" ADD COLUMN "productId" TEXT;
ALTER TABLE "CashEntry" ADD COLUMN "preOrderId" TEXT;

-- CreateTable
CREATE TABLE "PreOrder" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "customerId" TEXT,
    "guestName" TEXT NOT NULL DEFAULT '',
    "subtotal" DECIMAL(15,2) NOT NULL,
    "discount" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(15,2) NOT NULL,
    "expectedAt" TIMESTAMP(3),
    "note" TEXT NOT NULL DEFAULT '',
    "status" "PreOrderStatus" NOT NULL DEFAULT 'OPEN',
    "saleId" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PreOrder_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PreOrderItem" (
    "id" TEXT NOT NULL,
    "preOrderId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" DECIMAL(15,3) NOT NULL,
    "price" DECIMAL(15,2) NOT NULL,

    CONSTRAINT "PreOrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PreOrder_code_key" ON "PreOrder"("code");
CREATE UNIQUE INDEX "PreOrder_saleId_key" ON "PreOrder"("saleId");
CREATE INDEX "PreOrder_status_idx" ON "PreOrder"("status");
CREATE INDEX "PreOrder_customerId_idx" ON "PreOrder"("customerId");
CREATE INDEX "PreOrderItem_preOrderId_idx" ON "PreOrderItem"("preOrderId");
CREATE INDEX "PreOrderItem_productId_idx" ON "PreOrderItem"("productId");
CREATE INDEX "CashEntry_preOrderId_idx" ON "CashEntry"("preOrderId");
CREATE INDEX "OrderQuote_productId_idx" ON "OrderQuote"("productId");

-- AddForeignKey
ALTER TABLE "PreOrder" ADD CONSTRAINT "PreOrder_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PreOrder" ADD CONSTRAINT "PreOrder_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PreOrderItem" ADD CONSTRAINT "PreOrderItem_preOrderId_fkey" FOREIGN KEY ("preOrderId") REFERENCES "PreOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PreOrderItem" ADD CONSTRAINT "PreOrderItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CashEntry" ADD CONSTRAINT "CashEntry_preOrderId_fkey" FOREIGN KEY ("preOrderId") REFERENCES "PreOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OrderQuote" ADD CONSTRAINT "OrderQuote_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- App chỉ vào database qua máy chủ, nên khóa truy cập trực tiếp từ API của Supabase
ALTER TABLE "PreOrder" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PreOrderItem" ENABLE ROW LEVEL SECURITY;

-- Các bảng tính giá đã lưu trước đây: tạo sản phẩm tương ứng, tồn kho 0. Cách tính giá giống src/lib/orderPrice.ts,
-- cách so tên giống src/lib/services.ts (productForQuote). Tên đã có trong danh mục thì chỉ nối, không sửa sản phẩm.
WITH quote AS (
  SELECT DISTINCT ON (key) key, btrim(name) AS name, "imageUrl", c.cost, c.cost + s.ship + round((c.cost + s.ship) * "markupPct" / 100) AS price
  FROM "OrderQuote",
    LATERAL (SELECT lower(btrim(regexp_replace(normalize(name, NFC), '\s+', ' ', 'g'))) AS key) k,
    LATERAL (SELECT round(("priceUsd" + round("priceUsd" * "taxPct") / 100) * "rate") AS cost) c,
    LATERAL (SELECT round("weightKg" * "shipPerKg") AS ship) s
  ORDER BY key, "createdAt" DESC
), fresh AS (
  SELECT q.*, row_number() OVER (ORDER BY q.name) + COALESCE((SELECT max(substring(sku FROM 3)::bigint) FROM "Product" WHERE sku ~ '^SP[0-9]{1,9}$'), 0) AS n
  FROM quote q
  WHERE NOT EXISTS (SELECT 1 FROM "Product" p WHERE p.active AND lower(btrim(regexp_replace(normalize(p.name, NFC), '\s+', ' ', 'g'))) = q.key)
)
INSERT INTO "Product" ("id", "sku", "name", "category", "cost", "price", "imageUrl", "fromQuote", "updatedAt")
SELECT gen_random_uuid()::text, 'SP' || lpad(n::text, greatest(4, length(n::text)), '0'), name, 'Hàng order', cost, price, "imageUrl", true, CURRENT_TIMESTAMP
FROM fresh;

UPDATE "OrderQuote" q SET "productId" = (
  SELECT p.id FROM "Product" p
  WHERE p.active AND lower(btrim(regexp_replace(normalize(p.name, NFC), '\s+', ' ', 'g'))) = lower(btrim(regexp_replace(normalize(q.name, NFC), '\s+', ' ', 'g')))
  ORDER BY p."createdAt" LIMIT 1
);
