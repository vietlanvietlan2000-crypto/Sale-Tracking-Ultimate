-- Tài khoản ngân hàng và chuyển tiền giữa các quỹ
CREATE TABLE "BankAccount" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "bankName" TEXT NOT NULL,
    "accountNumber" TEXT NOT NULL,
    "holder" TEXT NOT NULL DEFAULT '',
    "openingBalance" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BankAccount_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "CashEntry" ADD COLUMN "bankAccountId" TEXT;
ALTER TABLE "CashEntry" ADD COLUMN "transferId" TEXT;

CREATE INDEX "CashEntry_bankAccountId_idx" ON "CashEntry"("bankAccountId");
CREATE INDEX "CashEntry_transferId_idx" ON "CashEntry"("transferId");

ALTER TABLE "CashEntry" ADD CONSTRAINT "CashEntry_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "BankAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "BankAccount" ENABLE ROW LEVEL SECURITY;
