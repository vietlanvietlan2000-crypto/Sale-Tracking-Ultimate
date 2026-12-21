-- Phiếu chi trả phí vận chuyển ngay trong đơn; xóa dòng phí thì phiếu chi của nó cũng bị xóa
ALTER TABLE "CashEntry" ADD COLUMN "shipmentId" TEXT;

CREATE UNIQUE INDEX "CashEntry_shipmentId_key" ON "CashEntry"("shipmentId");

ALTER TABLE "CashEntry" ADD CONSTRAINT "CashEntry_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "Shipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
