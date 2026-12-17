-- CreateEnum
CREATE TYPE "WalletTxType" AS ENUM ('TOPUP', 'SUBSCRIPTION_PURCHASE', 'REFUND', 'ADMIN_ADJUST');

-- CreateEnum
CREATE TYPE "QpayInvoiceStatus" AS ENUM ('PENDING', 'PAID', 'CANCELLED', 'EXPIRED');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "walletBalance" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "WalletTransaction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "WalletTxType" NOT NULL,
    "amount" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "qpayInvoiceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WalletTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QpayInvoice" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "senderInvoiceNo" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "status" "QpayInvoiceStatus" NOT NULL DEFAULT 'PENDING',
    "qrText" TEXT,
    "qrImage" TEXT,
    "shortUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" TIMESTAMP(3),

    CONSTRAINT "QpayInvoice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WalletTransaction_userId_createdAt_idx" ON "WalletTransaction"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "QpayInvoice_invoiceId_key" ON "QpayInvoice"("invoiceId");

-- CreateIndex
CREATE UNIQUE INDEX "QpayInvoice_senderInvoiceNo_key" ON "QpayInvoice"("senderInvoiceNo");

-- CreateIndex
CREATE INDEX "QpayInvoice_userId_createdAt_idx" ON "QpayInvoice"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "WalletTransaction" ADD CONSTRAINT "WalletTransaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WalletTransaction" ADD CONSTRAINT "WalletTransaction_qpayInvoiceId_fkey" FOREIGN KEY ("qpayInvoiceId") REFERENCES "QpayInvoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QpayInvoice" ADD CONSTRAINT "QpayInvoice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

