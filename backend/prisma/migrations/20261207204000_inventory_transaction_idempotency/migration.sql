ALTER TABLE "InventoryTransaction"
ADD COLUMN "idempotencyKey" VARCHAR(100);

CREATE UNIQUE INDEX "InventoryTransaction_idempotencyKey_key"
ON "InventoryTransaction"("idempotencyKey");
