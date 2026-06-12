import { boolean, doublePrecision, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const staffTable = pgTable("staff", {
  id: serial("id").primaryKey(),
  tenantId: integer("tenant_id").notNull(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  phone: text("phone").notNull(),
  email: text("email"),
  passwordHash: text("password_hash"),
  isActive: boolean("is_active").notNull().default(true),
  monthlySalary: doublePrecision("monthly_salary").default(0),
  hourlyRate: doublePrecision("hourly_rate").default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
