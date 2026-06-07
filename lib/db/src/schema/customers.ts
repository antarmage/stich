import { integer, jsonb, pgTable, serial, text, timestamp, date } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const customersTable = pgTable("customers", {
  id: serial("id").primaryKey(),
  tenantId: integer("tenant_id").notNull(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  whatsapp: text("whatsapp"),
  email: text("email"),
  address: text("address"),
  dob: date("dob", { mode: "string" }),
  anniversary: date("anniversary", { mode: "string" }),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const measurementsTable = pgTable("measurements", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id")
    .notNull()
    .references(() => customersTable.id, { onDelete: "cascade" }),
  tenantId: integer("tenant_id").notNull(),
  garmentType: text("garment_type").notNull(),
  version: integer("version").notNull().default(1),
  values: jsonb("values").$type<Record<string, number>>().notNull().default({}),
  notes: text("notes"),
  takenBy: text("taken_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const customersRelations = relations(customersTable, ({ many }) => ({
  measurements: many(measurementsTable),
}));

export const measurementsRelations = relations(measurementsTable, ({ one }) => ({
  customer: one(customersTable, {
    fields: [measurementsTable.customerId],
    references: [customersTable.id],
  }),
}));

export const customerDesignsTable = pgTable("customer_designs", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull().references(() => customersTable.id, { onDelete: "cascade" }),
  tenantId: integer("tenant_id").notNull(),
  objectPath: text("object_path").notNull(),
  title: text("title").notNull().default("Design"),
  tag: text("tag"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const customerDesignsRelations = relations(customerDesignsTable, ({ one }) => ({
  customer: one(customersTable, {
    fields: [customerDesignsTable.customerId],
    references: [customersTable.id],
  }),
}));
