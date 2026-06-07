import { integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { ordersTable } from "./orders";

export const designAgreementsTable = pgTable("design_agreements", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .unique()
    .references(() => ordersTable.id, { onDelete: "cascade" }),
  tenantId: integer("tenant_id").notNull(),
  fabricType: text("fabric_type"),
  fabricColor: text("fabric_color"),
  styleNotes: text("style_notes"),
  embellishments: text("embellishments"),
  liningDetails: text("lining_details"),
  colorPalette: text("color_palette"),
  designNotes: text("design_notes"),
  status: text("status").notNull().default("draft"),
  boutiqueSignedAt: timestamp("boutique_signed_at", { withTimezone: true }),
  boutiqueSignedBy: text("boutique_signed_by"),
  customerSignedAt: timestamp("customer_signed_at", { withTimezone: true }),
  customerSignedByName: text("customer_signed_by_name"),
  revisionNotes: text("revision_notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const designAgreementsRelations = relations(designAgreementsTable, ({ one }) => ({
  order: one(ordersTable, {
    fields: [designAgreementsTable.orderId],
    references: [ordersTable.id],
  }),
}));
