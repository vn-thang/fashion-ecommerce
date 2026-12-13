ALTER TABLE "Product"
ADD COLUMN "productCode" VARCHAR(100);

CREATE UNIQUE INDEX "Product_productCode_key"
ON "Product"("productCode");
