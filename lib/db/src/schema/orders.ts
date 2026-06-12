import { date, doublePrecision, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { customersTable } from "./customers";
import { staffTable } from "./staff";

export const ordersTable = pgTable("orders", {
  id: serial("id").primaryKey(),
  tenantId: integer("tenant_id").notNull(),
  orderNumber: text("order_number").notNull(),
  customerId: integer("customer_id")
    .notNull()
    .references(() => customersTable.id),
  status: text("status").notNull().default("received"),
  garmentType: text("garment_type").notNull(),
  description: text("description"),
  priority: text("priority").notNull().default("normal"),
  assignedStaffId: integer("assigned_staff_id").references(() => staffTable.id),
  promisedDeliveryDate: date("promised_delivery_date", { mode: "string" }),
  aiEstimatedCompletionDate: date("ai_estimated_completion_date", { mode: "string" }),
  workerEstimatedCompletionDate: date("worker_estimated_completion_date", { mode: "string" }),
  actualCompletionDate: date("actual_completion_date", { mode: "string" }),
  etaConfidenceScore: doublePrecision("eta_confidence_score"),
  riskScore: integer("risk_score"),
  predictedDelayDays: integer("predicted_delay_days"),
  garmentComplexity: text("garment_complexity").default("medium"),
  embroideryComplexity: text("embroidery_complexity").default("none"),
  numberOfPieces: integer("number_of_pieces").default(1),
  workerEtaRemarks: text("worker_eta_remarks"),
  orderType: text("order_type").notNull().default("with_material"),
  advanceAmount: doublePrecision("advance_amount").default(0),
  totalAmount: doublePrecision("total_amount").default(0),
  paidAmount: doublePrecision("paid_amount").default(0),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const productionStagesTable = pgTable("production_stages", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => ordersTable.id, { onDelete: "cascade" }),
  stageName: text("stage_name").notNull(),
  status: text("status").notNull().default("pending"),
  plannedStartDate: date("planned_start_date", { mode: "string" }),
  plannedEndDate: date("planned_end_date", { mode: "string" }),
  actualStartDate: date("actual_start_date", { mode: "string" }),
  actualEndDate: date("actual_end_date", { mode: "string" }),
  startedAt: timestamp("started_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  assignedStaffId: integer("assigned_staff_id"),
  notes: text("notes"),
});

export const ordersRelations = relations(ordersTable, ({ one, many }) => ({
  customer: one(customersTable, {
    fields: [ordersTable.customerId],
    references: [customersTable.id],
  }),
  assignedStaff: one(staffTable, {
    fields: [ordersTable.assignedStaffId],
    references: [staffTable.id],
  }),
  stages: many(productionStagesTable),
}));

export const productionStagesRelations = relations(productionStagesTable, ({ one }) => ({
  order: one(ordersTable, {
    fields: [productionStagesTable.orderId],
    references: [ordersTable.id],
  }),
}));
