import { doublePrecision, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const productsTable = pgTable("products", {
  id: serial("id").primaryKey(),
  tenantId: integer("tenant_id").notNull(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  sku: text("sku").notNull(),
  barcode: text("barcode"),
  brand: text("brand"),
  color: text("color"),
  size: text("size"),
  mrp: doublePrecision("mrp").notNull(),
  sellingPrice: doublePrecision("selling_price").notNull(),
  stockQuantity: integer("stock_quantity").notNull().default(0),
  reorderLevel: integer("reorder_level"),
  imageUrl: text("image_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
