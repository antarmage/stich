import { Router, type IRouter } from "express";
import { and, eq, ne, sql, desc, ilike } from "drizzle-orm";
import { db, ordersTable, customersTable, staffTable, productionStagesTable, activityLogTable } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";
import { getETAEngine } from "../lib/eta-engine.js";
import { calculateRiskScore } from "../lib/risk-engine.js";

const router: IRouter = Router();
router.use(requireAuth);

const ALL_STAGES = [
  { name: "Measurement",       durationPct: 0.05 },
  { name: "Fabric Allocation", durationPct: 0.05 },
  { name: "Cutting",           durationPct: 0.12 },
  { name: "Embroidery",        durationPct: 0.18 },
  { name: "Stitching",         durationPct: 0.25 },
  { name: "Trial",             durationPct: 0.07 },
  { name: "Alteration",        durationPct: 0.10 },
  { name: "Finishing",         durationPct: 0.08 },
  { name: "Packing",           durationPct: 0.05 },
  { name: "Delivery",          durationPct: 0.05 },
];

const KANBAN_STATUSES = [
  { status: "received",      label: "Received" },
  { status: "cutting",       label: "Cutting" },
  { status: "stitching",     label: "Stitching" },
  { status: "finishing",     label: "Finishing" },
  { status: "quality-check", label: "Quality Check" },
  { status: "ready",         label: "Ready" },
  { status: "delivered",     label: "Delivered" },
];

function addWorkingDays(startDate: Date, workDays: number): string {
  if (workDays <= 0) return startDate.toISOString().slice(0, 10);
  let count = 0;
  const d = new Date(startDate);
  while (count < workDays) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0) count++;
  }
  return d.toISOString().slice(0, 10);
}

async function getWorkerUtilization(staffId: number, tenantId: number): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(ordersTable)
    .where(
      and(
        eq(ordersTable.assignedStaffId, staffId),
        eq(ordersTable.tenantId, tenantId),
        sql`status NOT IN ('delivered','cancelled')`,
      ),
    );
  return Math.min(1, (row?.count ?? 0) / 8);
}

async function computeAndPersistETA(orderId: number, tenantId: number): Promise<void> {
  const order = await db.query.ordersTable.findFirst({
    where: and(eq(ordersTable.id, orderId), eq(ordersTable.tenantId, tenantId)),
  });
  if (!order || ["delivered", "cancelled"].includes(order.status)) return;

  const today = new Date().toISOString().slice(0, 10);

  const workerUtilizationRate = order.assignedStaffId
    ? await getWorkerUtilization(order.assignedStaffId, tenantId)
    : 0.5;

  const stages = await db.select().from(productionStagesTable).where(eq(productionStagesTable.orderId, orderId));
  const stagesOverdue = stages.filter(
    s => s.status !== "completed" && s.plannedEndDate && s.plannedEndDate < today,
  ).length;

  const etaEngine = getETAEngine();
  const etaResult = etaEngine.calculate({
    garmentType: order.garmentType,
    garmentComplexity: order.garmentComplexity ?? "medium",
    embroideryComplexity: order.embroideryComplexity ?? "none",
    numberOfPieces: order.numberOfPieces ?? 1,
    workerUtilizationRate,
  });

  const completedStages = stages.filter(s => s.status === "completed").length;
  const totalStages = stages.length || 1;
  const remainingPct = 1 - completedStages / totalStages;
  const remainingDays = Math.max(1, Math.ceil(etaResult.estimatedDays * remainingPct));
  const adjustedCompletion = addWorkingDays(new Date(), remainingDays);

  const riskResult = calculateRiskScore({
    promisedDeliveryDate: order.promisedDeliveryDate,
    aiEstimatedCompletionDate: adjustedCompletion,
    workerUtilizationRate,
    stagesOverdue,
    assignedStaffId: order.assignedStaffId,
    embroideryComplexity: order.embroideryComplexity,
  });

  await db.update(ordersTable).set({
    aiEstimatedCompletionDate: adjustedCompletion,
    etaConfidenceScore: etaResult.confidenceScore,
    riskScore: riskResult.riskScore,
    predictedDelayDays: riskResult.predictedDelayDays,
  }).where(eq(ordersTable.id, orderId));
}

function planStageDates(startDate: Date, totalDays: number): Array<{ plannedStartDate: string; plannedEndDate: string }> {
  let cursor = new Date(startDate);
  return ALL_STAGES.map(s => {
    const stageDays = Math.max(1, Math.ceil(totalDays * s.durationPct));
    const plannedStartDate = cursor.toISOString().slice(0, 10);
    const plannedEndDate = addWorkingDays(cursor, stageDays);
    cursor = new Date(plannedEndDate);
    cursor.setDate(cursor.getDate() + 1);
    return { plannedStartDate, plannedEndDate };
  });
}

async function formatOrder(o: typeof ordersTable.$inferSelect) {
  const customer = await db.query.customersTable.findFirst({ where: eq(customersTable.id, o.customerId) });
  const staff = o.assignedStaffId
    ? await db.query.staffTable.findFirst({ where: eq(staffTable.id, o.assignedStaffId) })
    : null;
  return {
    ...o,
    customerName: customer?.name ?? "",
    customerPhone: customer?.phone ?? null,
    assignedStaffName: staff?.name ?? null,
    createdAt: o.createdAt.toISOString(),
  };
}

function nextOrderNumber(count: number): string {
  const year = new Date().getFullYear();
  return `SF-${year}-${String(count + 1).padStart(4, "0")}`;
}

router.get("/orders/kanban", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const all = await db
    .select()
    .from(ordersTable)
    .where(and(eq(ordersTable.tenantId, tenantId), ne(ordersTable.status, "cancelled")))
    .orderBy(desc(ordersTable.createdAt));

  const columns = await Promise.all(
    KANBAN_STATUSES.map(async col => ({
      status: col.status,
      label: col.label,
      orders: await Promise.all(all.filter(o => o.status === col.status).map(formatOrder)),
    })),
  );

  res.json({ columns });
});

router.get("/orders/delivery-recommendation", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const { garmentType, garmentComplexity, embroideryComplexity, numberOfPieces, assignedStaffId } = req.query as Record<string, string>;

  if (!garmentType) { res.status(400).json({ error: "garmentType required" }); return; }

  const staffId = assignedStaffId ? parseInt(assignedStaffId) : undefined;
  const workerUtilizationRate = staffId ? await getWorkerUtilization(staffId, tenantId) : 0.5;

  const etaEngine = getETAEngine();
  const result = etaEngine.calculate({
    garmentType,
    garmentComplexity: garmentComplexity ?? "medium",
    embroideryComplexity: embroideryComplexity ?? "none",
    numberOfPieces: numberOfPieces ? parseInt(numberOfPieces) : 1,
    workerUtilizationRate,
  });

  res.json({
    estimatedDays: result.estimatedDays,
    earliestDate: result.earliestDate,
    safeDate: result.safeDate,
    highRiskDate: result.highRiskDate,
    confidenceScore: result.confidenceScore,
    factors: result.factors,
    workerUtilizationRate: Math.round(workerUtilizationRate * 100),
  });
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
    const matchingCustomers = await db
      .select({ id: customersTable.id })
      .from(customersTable)
      .where(and(eq(customersTable.tenantId, tenantId), ilike(customersTable.name, `%${search}%`)));
    const cids = new Set(matchingCustomers.map(c => c.id));
    rows = rows.filter(r => r.orderNumber.toLowerCase().includes(s) || cids.has(r.customerId) || r.garmentType.toLowerCase().includes(s));
  }

  const total = rows.length;
  const data = await Promise.all(rows.slice(offset, offset + limit).map(formatOrder));
  res.json({ data, total, page, limit });
});

router.post("/orders", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const {
    customerId, garmentType, description, priority, assignedStaffId,
    promisedDeliveryDate, advanceAmount, totalAmount, notes,
    garmentComplexity, embroideryComplexity, numberOfPieces,
  } = req.body as {
    customerId: number; garmentType: string; priority?: string; description?: string;
    assignedStaffId?: number; promisedDeliveryDate?: string; advanceAmount?: number; totalAmount?: number; notes?: string;
    garmentComplexity?: string; embroideryComplexity?: string; numberOfPieces?: number;
  };

  if (!customerId || !garmentType) { res.status(400).json({ error: "customerId and garmentType required" }); return; }

  const customer = await db.query.customersTable.findFirst({ where: eq(customersTable.id, customerId) });
  if (!customer) { res.status(404).json({ error: "Customer not found" }); return; }

  const [countRow] = await db.select({ count: sql<number>`count(*)::int` }).from(ordersTable).where(eq(ordersTable.tenantId, tenantId));
  const orderNumber = nextOrderNumber(countRow?.count ?? 0);

  const workerUtilizationRate = assignedStaffId ? await getWorkerUtilization(assignedStaffId, tenantId) : 0.5;

  const etaEngine = getETAEngine();
  const etaResult = etaEngine.calculate({
    garmentType,
    garmentComplexity: garmentComplexity ?? "medium",
    embroideryComplexity: embroideryComplexity ?? "none",
    numberOfPieces: numberOfPieces ?? 1,
    workerUtilizationRate,
  });

  const riskResult = calculateRiskScore({
    promisedDeliveryDate: promisedDeliveryDate ?? null,
    aiEstimatedCompletionDate: etaResult.estimatedCompletionDate,
    workerUtilizationRate,
    stagesOverdue: 0,
    assignedStaffId: assignedStaffId ?? null,
    embroideryComplexity: embroideryComplexity ?? "none",
  });

  const [order] = await db.insert(ordersTable).values({
    tenantId, orderNumber, customerId,
    status: "received",
    garmentType, description,
    priority: priority ?? "normal",
    assignedStaffId: assignedStaffId ?? null,
    promisedDeliveryDate: promisedDeliveryDate ?? null,
    garmentComplexity: garmentComplexity ?? "medium",
    embroideryComplexity: embroideryComplexity ?? "none",
    numberOfPieces: numberOfPieces ?? 1,
    aiEstimatedCompletionDate: etaResult.estimatedCompletionDate,
    etaConfidenceScore: etaResult.confidenceScore,
    riskScore: riskResult.riskScore,
    predictedDelayDays: riskResult.predictedDelayDays,
    advanceAmount: advanceAmount ?? 0,
    totalAmount: totalAmount ?? 0,
    paidAmount: 0,
    notes,
  }).returning();

  const stageDates = planStageDates(new Date(), etaResult.estimatedDays);
  await db.insert(productionStagesTable).values(
    ALL_STAGES.map((s, i) => ({
      orderId: order.id,
      stageName: s.name,
      status: "pending",
      plannedStartDate: stageDates[i]!.plannedStartDate,
      plannedEndDate: stageDates[i]!.plannedEndDate,
    })),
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

  const { garmentType, description, priority, assignedStaffId, promisedDeliveryDate, advanceAmount, totalAmount, notes, garmentComplexity, embroideryComplexity, numberOfPieces } = req.body as Partial<typeof ordersTable.$inferInsert>;
  const [updated] = await db.update(ordersTable).set({
    ...(garmentType ? { garmentType } : {}),
    ...(description !== undefined ? { description } : {}),
    ...(priority ? { priority } : {}),
    ...(assignedStaffId !== undefined ? { assignedStaffId } : {}),
    ...(promisedDeliveryDate !== undefined ? { promisedDeliveryDate } : {}),
    ...(advanceAmount !== undefined ? { advanceAmount } : {}),
    ...(totalAmount !== undefined ? { totalAmount } : {}),
    ...(notes !== undefined ? { notes } : {}),
    ...(garmentComplexity ? { garmentComplexity } : {}),
    ...(embroideryComplexity ? { embroideryComplexity } : {}),
    ...(numberOfPieces !== undefined ? { numberOfPieces } : {}),
  }).where(eq(ordersTable.id, id)).returning();

  await computeAndPersistETA(id, tenantId);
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

  await computeAndPersistETA(id, tenantId);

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
  const { workerEstimatedCompletionDate, promisedDeliveryDate, workerEtaRemarks } = req.body as {
    workerEstimatedCompletionDate?: string;
    promisedDeliveryDate?: string;
    workerEtaRemarks?: string;
  };

  const existing = await db.query.ordersTable.findFirst({ where: and(eq(ordersTable.id, id), eq(ordersTable.tenantId, tenantId)) });
  if (!existing) { res.status(404).json({ error: "Order not found" }); return; }

  const [updated] = await db.update(ordersTable).set({
    ...(workerEstimatedCompletionDate !== undefined ? { workerEstimatedCompletionDate } : {}),
    ...(promisedDeliveryDate !== undefined ? { promisedDeliveryDate } : {}),
    ...(workerEtaRemarks !== undefined ? { workerEtaRemarks } : {}),
  }).where(eq(ordersTable.id, id)).returning();

  await computeAndPersistETA(id, tenantId);
  res.json(await formatOrder(updated));
});

router.get("/orders/:id/stages", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  const order = await db.query.ordersTable.findFirst({ where: and(eq(ordersTable.id, id), eq(ordersTable.tenantId, tenantId)) });
  if (!order) { res.status(404).json({ error: "Order not found" }); return; }

  const stages = await db.select().from(productionStagesTable).where(eq(productionStagesTable.orderId, id));

  const enriched = await Promise.all(stages.map(async s => {
    const staff = s.assignedStaffId
      ? await db.query.staffTable.findFirst({ where: eq(staffTable.id, s.assignedStaffId) })
      : null;
    return { ...s, assignedStaffName: staff?.name ?? null };
  }));

  res.json(enriched);
});

router.patch("/orders/:id/stages", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const orderId = parseInt(req.params["id"] ?? "");
  const { stageName, status, plannedStartDate, plannedEndDate, actualStartDate, actualEndDate, startedAt, completedAt, assignedStaffId, notes } = req.body as {
    stageName: string; status?: string;
    plannedStartDate?: string; plannedEndDate?: string;
    actualStartDate?: string; actualEndDate?: string;
    startedAt?: string; completedAt?: string;
    assignedStaffId?: number; notes?: string;
  };

  const order = await db.query.ordersTable.findFirst({ where: and(eq(ordersTable.id, orderId), eq(ordersTable.tenantId, tenantId)) });
  if (!order) { res.status(404).json({ error: "Order not found" }); return; }

  const stage = await db.query.productionStagesTable.findFirst({
    where: and(eq(productionStagesTable.orderId, orderId), eq(productionStagesTable.stageName, stageName)),
  });
  if (!stage) { res.status(404).json({ error: "Stage not found" }); return; }

  // Derive status from timestamps when not explicitly provided
  const derivedStatus = status ?? (completedAt ? "completed" : startedAt ? "in_progress" : undefined);

  const [updated] = await db.update(productionStagesTable).set({
    ...(derivedStatus !== undefined ? { status: derivedStatus } : {}),
    ...(plannedStartDate !== undefined ? { plannedStartDate } : {}),
    ...(plannedEndDate !== undefined ? { plannedEndDate } : {}),
    ...(actualStartDate !== undefined ? { actualStartDate } : {}),
    ...(actualEndDate !== undefined ? { actualEndDate } : {}),
    ...(startedAt !== undefined ? { startedAt: new Date(startedAt) } : {}),
    ...(completedAt !== undefined ? { completedAt: new Date(completedAt) } : {}),
    ...(assignedStaffId !== undefined ? { assignedStaffId } : {}),
    ...(notes !== undefined ? { notes } : {}),
  }).where(eq(productionStagesTable.id, stage.id)).returning();

  await computeAndPersistETA(orderId, tenantId);

  const staff = updated.assignedStaffId
    ? await db.query.staffTable.findFirst({ where: eq(staffTable.id, updated.assignedStaffId) })
    : null;

  res.json({ ...updated, assignedStaffName: staff?.name ?? null });
});

export default router;
