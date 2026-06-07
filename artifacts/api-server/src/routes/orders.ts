import { Router, type IRouter } from "express";
import { and, eq, ne, sql, desc, ilike } from "drizzle-orm";
import { db, ordersTable, customersTable, staffTable, productionStagesTable, activityLogTable } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";

const router: IRouter = Router();
router.use(requireAuth);

const DEFAULT_STAGES = ["Cutting", "Stitching", "Finishing", "Quality Check"];

const KANBAN_STATUSES = [
  { status: "received", label: "Received" },
  { status: "cutting", label: "Cutting" },
  { status: "stitching", label: "Stitching" },
  { status: "finishing", label: "Finishing" },
  { status: "quality-check", label: "Quality Check" },
  { status: "ready", label: "Ready" },
  { status: "delivered", label: "Delivered" },
];

async function formatOrder(o: typeof ordersTable.$inferSelect) {
  const customer = await db.query.customersTable.findFirst({ where: eq(customersTable.id, o.customerId) });
  const staff = o.assignedStaffId ? await db.query.staffTable.findFirst({ where: eq(staffTable.id, o.assignedStaffId) }) : null;
  return {
    ...o,
    customerName: customer?.name ?? "",
    customerPhone: customer?.phone ?? null,
    assignedStaffName: staff?.name ?? null,
    createdAt: o.createdAt.toISOString(),
  };
}

function nextOrderNumber(count: number, tenantId: number): string {
  const year = new Date().getFullYear();
  return `SF-${year}-${String(count + 1).padStart(4, "0")}`;
}

// Kanban must be before /orders/:id to avoid route shadowing
router.get("/orders/kanban", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const all = await db.select().from(ordersTable).where(and(eq(ordersTable.tenantId, tenantId), ne(ordersTable.status, "cancelled"))).orderBy(desc(ordersTable.createdAt));

  const columns = await Promise.all(
    KANBAN_STATUSES.map(async col => ({
      status: col.status,
      label: col.label,
      orders: await Promise.all(all.filter(o => o.status === col.status).map(formatOrder)),
    })),
  );

  res.json({ columns });
});

router.get("/orders", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const status = req.query["status"] as string | undefined;
  const search = req.query["search"] as string | undefined;
  const assignedStaffId = req.query["assignedStaffId"] ? parseInt(String(req.query["assignedStaffId"])) : undefined;
  const page = Math.max(1, parseInt(String(req.query["page"] ?? "1")));
  const limit = Math.min(100, parseInt(String(req.query["limit"] ?? "20")));
  const offset = (page - 1) * limit;

  let rows = await db.select().from(ordersTable).where(eq(ordersTable.tenantId, tenantId)).orderBy(desc(ordersTable.createdAt));
  if (status) rows = rows.filter(r => r.status === status);
  if (assignedStaffId) rows = rows.filter(r => r.assignedStaffId === assignedStaffId);

  if (search) {
    const s = search.toLowerCase();
    const matchingCustomers = await db.select({ id: customersTable.id }).from(customersTable)
      .where(and(eq(customersTable.tenantId, tenantId), ilike(customersTable.name, `%${search}%`)));
    const cids = new Set(matchingCustomers.map(c => c.id));
    rows = rows.filter(r => r.orderNumber.toLowerCase().includes(s) || cids.has(r.customerId) || r.garmentType.toLowerCase().includes(s));
  }

  const total = rows.length;
  const page_rows = rows.slice(offset, offset + limit);
  const data = await Promise.all(page_rows.map(formatOrder));
  res.json({ data, total, page, limit });
});

router.post("/orders", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const { customerId, garmentType, description, priority, assignedStaffId, promisedDeliveryDate, advanceAmount, totalAmount, notes } = req.body as {
    customerId: number; garmentType: string; priority: string; description?: string;
    assignedStaffId?: number; promisedDeliveryDate?: string; advanceAmount?: number; totalAmount?: number; notes?: string;
  };

  if (!customerId || !garmentType) { res.status(400).json({ error: "customerId and garmentType required" }); return; }

  const [countRow] = await db.select({ count: sql<number>`count(*)::int` }).from(ordersTable).where(eq(ordersTable.tenantId, tenantId));
  const orderNumber = nextOrderNumber(countRow?.count ?? 0, tenantId);

  const customer = await db.query.customersTable.findFirst({ where: eq(customersTable.id, customerId) });
  if (!customer) { res.status(404).json({ error: "Customer not found" }); return; }

  const [order] = await db.insert(ordersTable).values({
    tenantId, orderNumber, customerId,
    status: "received",
    garmentType, description,
    priority: priority ?? "normal",
    assignedStaffId: assignedStaffId ?? null,
    promisedDeliveryDate: promisedDeliveryDate ?? null,
    advanceAmount: advanceAmount ?? 0,
    totalAmount: totalAmount ?? 0,
    paidAmount: 0,
    notes,
  }).returning();

  await db.insert(productionStagesTable).values(
    DEFAULT_STAGES.map(stageName => ({ orderId: order.id, stageName, status: "pending" })),
  );

  await db.insert(activityLogTable).values({
    tenantId, type: "order_created",
    description: `Order ${orderNumber} created for ${customer.name}`,
    entityId: order.id, entityType: "order", customerName: customer.name,
  });

  res.status(201).json(await formatOrder(order));
});

router.get("/orders/:id", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const order = await db.query.ordersTable.findFirst({ where: and(eq(ordersTable.id, id), eq(ordersTable.tenantId, tenantId)) });
  if (!order) { res.status(404).json({ error: "Order not found" }); return; }
  res.json(await formatOrder(order));
});

router.patch("/orders/:id", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  const existing = await db.query.ordersTable.findFirst({ where: and(eq(ordersTable.id, id), eq(ordersTable.tenantId, tenantId)) });
  if (!existing) { res.status(404).json({ error: "Order not found" }); return; }

  const { garmentType, description, priority, assignedStaffId, promisedDeliveryDate, advanceAmount, totalAmount, notes } = req.body as Partial<typeof ordersTable.$inferInsert>;
  const [updated] = await db.update(ordersTable).set({
    ...(garmentType ? { garmentType } : {}), ...(description !== undefined ? { description } : {}),
    ...(priority ? { priority } : {}), ...(assignedStaffId !== undefined ? { assignedStaffId } : {}),
    ...(promisedDeliveryDate !== undefined ? { promisedDeliveryDate } : {}),
    ...(advanceAmount !== undefined ? { advanceAmount } : {}), ...(totalAmount !== undefined ? { totalAmount } : {}),
    ...(notes !== undefined ? { notes } : {}),
  }).where(eq(ordersTable.id, id)).returning();
  res.json(await formatOrder(updated));
});

router.delete("/orders/:id", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  await db.delete(ordersTable).where(and(eq(ordersTable.id, id), eq(ordersTable.tenantId, tenantId)));
  res.status(204).send();
});

router.patch("/orders/:id/status", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  const { status, notes } = req.body as { status: string; notes?: string };
  if (!status) { res.status(400).json({ error: "status required" }); return; }

  const existing = await db.query.ordersTable.findFirst({ where: and(eq(ordersTable.id, id), eq(ordersTable.tenantId, tenantId)) });
  if (!existing) { res.status(404).json({ error: "Order not found" }); return; }

  const updates: Partial<typeof ordersTable.$inferInsert> = { status, ...(notes !== undefined ? { notes } : {}) };
  if (status === "delivered") updates.actualCompletionDate = new Date().toISOString().slice(0, 10);

  const [updated] = await db.update(ordersTable).set(updates).where(eq(ordersTable.id, id)).returning();

  const customer = await db.query.customersTable.findFirst({ where: eq(customersTable.id, existing.customerId) });
  await db.insert(activityLogTable).values({
    tenantId, type: "order_status_changed",
    description: `Order ${existing.orderNumber} moved to ${status}`,
    entityId: id, entityType: "order", customerName: customer?.name ?? null,
  });

  res.json(await formatOrder(updated));
});

router.patch("/orders/:id/eta", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  const { workerEstimatedCompletionDate, promisedDeliveryDate } = req.body as { workerEstimatedCompletionDate?: string; promisedDeliveryDate?: string; etaRemarks?: string };

  const existing = await db.query.ordersTable.findFirst({ where: and(eq(ordersTable.id, id), eq(ordersTable.tenantId, tenantId)) });
  if (!existing) { res.status(404).json({ error: "Order not found" }); return; }

  const [updated] = await db.update(ordersTable).set({
    ...(workerEstimatedCompletionDate !== undefined ? { workerEstimatedCompletionDate } : {}),
    ...(promisedDeliveryDate !== undefined ? { promisedDeliveryDate } : {}),
  }).where(eq(ordersTable.id, id)).returning();

  res.json(await formatOrder(updated));
});

router.get("/orders/:id/stages", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  const order = await db.query.ordersTable.findFirst({ where: and(eq(ordersTable.id, id), eq(ordersTable.tenantId, tenantId)) });
  if (!order) { res.status(404).json({ error: "Order not found" }); return; }

  const stages = await db.select().from(productionStagesTable).where(eq(productionStagesTable.orderId, id));
  res.json(stages.map(s => ({ ...s, assignedStaffName: null })));
});

router.patch("/orders/:id/stages", async (req, res): Promise<void> => {
  const { stageName, status, actualStartDate, actualEndDate, assignedStaffId, notes } = req.body as {
    stageName: string; status: string; actualStartDate?: string; actualEndDate?: string; assignedStaffId?: number; notes?: string;
  };
  const orderId = parseInt(req.params["id"] ?? "");

  const stage = await db.query.productionStagesTable.findFirst({ where: and(eq(productionStagesTable.orderId, orderId), eq(productionStagesTable.stageName, stageName)) });
  if (!stage) { res.status(404).json({ error: "Stage not found" }); return; }

  const [updated] = await db.update(productionStagesTable).set({
    status, ...(actualStartDate !== undefined ? { actualStartDate } : {}),
    ...(actualEndDate !== undefined ? { actualEndDate } : {}),
    ...(assignedStaffId !== undefined ? { assignedStaffId } : {}),
    ...(notes !== undefined ? { notes } : {}),
  }).where(eq(productionStagesTable.id, stage.id)).returning();

  res.json({ ...updated, assignedStaffName: null });
});

export default router;
