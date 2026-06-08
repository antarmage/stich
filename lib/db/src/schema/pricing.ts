import { doublePrecision, integer, pgTable, serial, text } from "drizzle-orm/pg-core";

export const pricingRulesTable = pgTable("pricing_rules", {
  id: serial("id").primaryKey(),
  tenantId: integer("tenant_id").notNull(),
  garmentType: text("garment_type").notNull(),
  orderType: text("order_type").notNull(),
  basePrice: doublePrecision("base_price").notNull().default(0),
});
