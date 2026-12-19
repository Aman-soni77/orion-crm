-- Additive catalogue tables. Existing product, enquiry, quotation, and order rows are left in place.
ALTER TABLE "products" ALTER COLUMN "breakingLoadKn" DROP NOT NULL;
ALTER TABLE "products" ADD COLUMN "sourceSlug" TEXT;
ALTER TABLE "products" ADD COLUMN "sourceUrl" TEXT;
ALTER TABLE "products" ADD COLUMN "constructionCode" TEXT;
ALTER TABLE "products" ADD COLUMN "specNote" TEXT;
ALTER TABLE "products" ADD COLUMN "specColumns" JSONB;
ALTER TABLE "products" ADD COLUMN "diameterMinMm" DECIMAL(8,2);
ALTER TABLE "products" ADD COLUMN "diameterMaxMm" DECIMAL(8,2);
CREATE UNIQUE INDEX "products_sourceSlug_key" ON "products"("sourceSlug");

CREATE TABLE "product_category_links" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    CONSTRAINT "product_category_links_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "product_spec_rows" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "diameterMm" DECIMAL(8,2) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "values" JSONB NOT NULL,
    CONSTRAINT "product_spec_rows_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "product_highlights" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "product_highlights_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "product_category_links_productId_categoryId_key" ON "product_category_links"("productId", "categoryId");
CREATE INDEX "product_category_links_categoryId_idx" ON "product_category_links"("categoryId");
CREATE UNIQUE INDEX "product_spec_rows_productId_diameterMm_key" ON "product_spec_rows"("productId", "diameterMm");
CREATE INDEX "product_spec_rows_productId_idx" ON "product_spec_rows"("productId");
CREATE INDEX "product_highlights_productId_kind_idx" ON "product_highlights"("productId", "kind");

ALTER TABLE "product_category_links" ADD CONSTRAINT "product_category_links_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_category_links" ADD CONSTRAINT "product_category_links_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "product_categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_spec_rows" ADD CONSTRAINT "product_spec_rows_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_highlights" ADD CONSTRAINT "product_highlights_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
