import { doublePrecision, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const inventoryItemsTable = pgTable("inventory_items", {
  id: serial("id").primaryKey(),
  tenantId: integer("tenant_id").notNull(),
  name: text("name").notNull(),
  type: text("type").notNull(),
  unit: text("unit").notNull(),
  quantity: doublePrecision("quantity").notNull().default(0),
  reorderLevel: doublePrecision("reorder_level"),
  costPerUnit: doublePrecision("cost_per_unit"),
  supplier: text("supplier"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const inventoryTransactionsTable = pgTable("inventory_transactions", {
  id: serial("id").primaryKey(),
  inventoryItemId: integer("inventory_item_id")
    .notNull()
    .references(() => inventoryItemsTable.id, { onDelete: "cascade" }),
  transactionType: text("transaction_type").notNull(),
  quantity: doublePrecision("quantity").notNull(),
  notes: text("notes"),
  orderId: integer("order_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const inventoryItemsRelations = relations(inventoryItemsTable, ({ many }) => ({
  transactions: many(inventoryTransactionsTable),
}));

export const inventoryTransactionsRelations = relations(inventoryTransactionsTable, ({ one }) => ({
  item: one(inventoryItemsTable, {
    fields: [inventoryTransactionsTable.inventoryItemId],
    references: [inventoryItemsTable.id],
  }),
}));
