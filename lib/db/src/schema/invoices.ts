import { pgTable, serial, text, doublePrecision, integer, timestamp, date } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const invoicesTable = pgTable("invoices", {
  id: serial("id").primaryKey(),
  tenantId: integer("tenant_id").notNull().default(1),
  invoiceNumber: text("invoice_number").notNull(),
  customerId: integer("customer_id").notNull(),
  customerName: text("customer_name").notNull(),
  orderId: integer("order_id"),
  status: text("status").notNull().default("draft"),
  subtotal: doublePrecision("subtotal").notNull().default(0),
  discount: doublePrecision("discount").notNull().default(0),
  gstRate: doublePrecision("gst_rate").notNull().default(0),
  gstAmount: doublePrecision("gst_amount").notNull().default(0),
  total: doublePrecision("total").notNull().default(0),
  paidAmount: doublePrecision("paid_amount").notNull().default(0),
  dueAmount: doublePrecision("due_amount").notNull().default(0),
  dueDate: date("due_date", { mode: "string" }),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const invoiceLineItemsTable = pgTable("invoice_line_items", {
  id: serial("id").primaryKey(),
  invoiceId: integer("invoice_id")
    .notNull()
    .references(() => invoicesTable.id, { onDelete: "cascade" }),
  description: text("description").notNull(),
  quantity: doublePrecision("quantity").notNull().default(1),
  unitPrice: doublePrecision("unit_price").notNull().default(0),
  total: doublePrecision("total").notNull().default(0),
});

export const invoicePaymentsTable = pgTable("invoice_payments", {
  id: serial("id").primaryKey(),
  invoiceId: integer("invoice_id")
    .notNull()
    .references(() => invoicesTable.id, { onDelete: "cascade" }),
  amount: doublePrecision("amount").notNull(),
  paymentMode: text("payment_mode").notNull(),
  reference: text("reference"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const invoicesRelations = relations(invoicesTable, ({ many }) => ({
  items: many(invoiceLineItemsTable),
  payments: many(invoicePaymentsTable),
}));

export const invoiceLineItemsRelations = relations(invoiceLineItemsTable, ({ one }) => ({
  invoice: one(invoicesTable, {
    fields: [invoiceLineItemsTable.invoiceId],
    references: [invoicesTable.id],
  }),
}));

export const invoicePaymentsRelations = relations(invoicePaymentsTable, ({ one }) => ({
  invoice: one(invoicesTable, {
    fields: [invoicePaymentsTable.invoiceId],
    references: [invoicesTable.id],
  }),
}));
