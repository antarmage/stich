import { Router, type IRouter } from "express";
import { and, eq, ilike, sql, desc } from "drizzle-orm";
import { db, customersTable, measurementsTable, ordersTable, activityLogTable, invoicesTable, customerDesignsTable } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";

const router: IRouter = Router();
router.use(requireAuth);

function fmt(c: typeof customersTable.$inferSelect & { totalOrders?: number | null; totalSpent?: number | null }) {
  return {
    ...c,
    createdAt: c.createdAt.toISOString(),
    totalOrders: c.totalOrders ?? null,
    totalSpent: c.totalSpent ?? null,
  };
}

router.get("/customers", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const search = req.query["search"] as string | undefined;
  const page = Math.max(1, parseInt(String(req.query["page"] ?? "1")));
  const limit = Math.min(100, parseInt(String(req.query["limit"] ?? "20")));
  const offset = (page - 1) * limit;

  const where = search
    ? and(eq(customersTable.tenantId, tenantId), ilike(customersTable.name, `%${search}%`))
    : eq(customersTable.tenantId, tenantId);

  const [rows, totalRows] = await Promise.all([
    db.select().from(customersTable).where(where).orderBy(desc(customersTable.createdAt)).limit(limit).offset(offset),
    db.select({ count: sql<number>`count(*)::int` }).from(customersTable).where(where),
  ]);

  const total = totalRows[0]?.count ?? 0;

  const enriched = await Promise.all(
    rows.map(async c => {
      const [orderStats] = await db
        .select({ count: sql<number>`count(*)::int`, total: sql<number>`coalesce(sum(total_amount),0)::float` })
        .from(ordersTable)
        .where(and(eq(ordersTable.customerId, c.id), eq(ordersTable.tenantId, tenantId)));
      return { ...c, totalOrders: orderStats?.count ?? 0, totalSpent: orderStats?.total ?? 0 };
    }),
  );

  res.json({ data: enriched.map(fmt), total, page, limit });
});

router.post("/customers", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const { name, phone, whatsapp, email, address, dob, anniversary, notes } = req.body as Record<string, string>;

  if (!name || !phone) {
    res.status(400).json({ error: "name and phone are required" });
    return;
  }

  const [c] = await db.insert(customersTable).values({ tenantId, name, phone, whatsapp, email, address, dob, anniversary, notes }).returning();
  await db.insert(activityLogTable).values({ tenantId, type: "customer_added", description: `New customer ${name} added`, entityId: c.id, entityType: "customer", customerName: name });

  res.status(201).json(fmt({ ...c, totalOrders: 0, totalSpent: 0 }));
});

router.get("/customers/:id", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const c = await db.query.customersTable.findFirst({ where: and(eq(customersTable.id, id), eq(customersTable.tenantId, tenantId)) });
  if (!c) { res.status(404).json({ error: "Customer not found" }); return; }

  const [orderStats] = await db
    .select({ count: sql<number>`count(*)::int`, total: sql<number>`coalesce(sum(total_amount),0)::float` })
    .from(ordersTable)
    .where(and(eq(ordersTable.customerId, id), eq(ordersTable.tenantId, tenantId)));

  res.json(fmt({ ...c, totalOrders: orderStats?.count ?? 0, totalSpent: orderStats?.total ?? 0 }));
});

router.patch("/customers/:id", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const existing = await db.query.customersTable.findFirst({ where: and(eq(customersTable.id, id), eq(customersTable.tenantId, tenantId)) });
  if (!existing) { res.status(404).json({ error: "Customer not found" }); return; }

  const fields = req.body as Partial<typeof customersTable.$inferInsert>;
  const [updated] = await db.update(customersTable).set(fields).where(eq(customersTable.id, id)).returning();

  res.json(fmt({ ...updated, totalOrders: null, totalSpent: null }));
});

router.delete("/customers/:id", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  await db.delete(customersTable).where(and(eq(customersTable.id, id), eq(customersTable.tenantId, tenantId)));
  res.status(204).send();
});

router.get("/customers/:id/timeline", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  const rows = await db.select().from(activityLogTable)
    .where(and(eq(activityLogTable.tenantId, tenantId), eq(activityLogTable.entityId, id), eq(activityLogTable.entityType, "customer")))
    .orderBy(desc(activityLogTable.createdAt))
    .limit(20);

  res.json(rows.map(r => ({ ...r, timestamp: r.createdAt.toISOString() })));
});

router.get("/customers/:id/stats", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");

  const [orderStats] = await db
    .select({
      totalOrders: sql<number>`count(*)::int`,
      totalSpent: sql<number>`coalesce(sum(total_amount),0)::float`,
      lastOrderDate: sql<string | null>`max(created_at)::text`,
      avgOrderValue: sql<number | null>`avg(total_amount)::float`,
    })
    .from(ordersTable)
    .where(and(eq(ordersTable.customerId, id), eq(ordersTable.tenantId, tenantId)));

  const [invoiceStats] = await db
    .select({ pendingPayments: sql<number>`coalesce(sum(due_amount),0)::float` })
    .from(invoicesTable)
    .where(and(eq(invoicesTable.customerId, id), eq(invoicesTable.tenantId, tenantId)));

  res.json({
    totalOrders: orderStats?.totalOrders ?? 0,
    totalSpent: orderStats?.totalSpent ?? 0,
    lastOrderDate: orderStats?.lastOrderDate ?? null,
    avgOrderValue: orderStats?.avgOrderValue ?? null,
    pendingPayments: invoiceStats?.pendingPayments ?? 0,
  });
});

// Measurements
router.get("/customers/:customerId/measurements", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const customerId = parseInt(req.params["customerId"] ?? "");
  const rows = await db.select().from(measurementsTable)
    .where(and(eq(measurementsTable.customerId, customerId), eq(measurementsTable.tenantId, tenantId)))
    .orderBy(desc(measurementsTable.createdAt));

  res.json(rows.map(r => ({ ...r, createdAt: r.createdAt.toISOString() })));
});

router.post("/customers/:customerId/measurements", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const customerId = parseInt(req.params["customerId"] ?? "");
  const { garmentType, values, notes, takenBy } = req.body as { garmentType: string; values: Record<string, number>; notes?: string; takenBy?: string };

  if (!garmentType || !values) {
    res.status(400).json({ error: "garmentType and values required" });
    return;
  }

  const [latest] = await db.select({ version: measurementsTable.version })
    .from(measurementsTable)
    .where(and(eq(measurementsTable.customerId, customerId), eq(measurementsTable.garmentType, garmentType), eq(measurementsTable.tenantId, tenantId)))
    .orderBy(desc(measurementsTable.version))
    .limit(1);

  const version = (latest?.version ?? 0) + 1;
  const [m] = await db.insert(measurementsTable).values({ customerId, tenantId, garmentType, values, notes, takenBy, version }).returning();

  res.status(201).json({ ...m, createdAt: m.createdAt.toISOString() });
});

router.get("/measurements/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params["id"] ?? "");
  const m = await db.query.measurementsTable.findFirst({ where: eq(measurementsTable.id, id) });
  if (!m) { res.status(404).json({ error: "Not found" }); return; }
  res.json({ ...m, createdAt: m.createdAt.toISOString() });
});

router.patch("/measurements/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params["id"] ?? "");
  const { garmentType, values, notes } = req.body as Partial<{ garmentType: string; values: Record<string, number>; notes: string }>;
  const [m] = await db.update(measurementsTable).set({ ...(garmentType ? { garmentType } : {}), ...(values ? { values } : {}), ...(notes !== undefined ? { notes } : {}) }).where(eq(measurementsTable.id, id)).returning();
  if (!m) { res.status(404).json({ error: "Not found" }); return; }
  res.json({ ...m, createdAt: m.createdAt.toISOString() });
});

// ── Customer designs ─────────────────────────────────────────────────────────

router.get("/customers/:customerId/designs", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const customerId = parseInt(req.params["customerId"] ?? "");
  if (isNaN(customerId)) { res.status(400).json({ error: "Invalid customerId" }); return; }

  const rows = await db
    .select()
    .from(customerDesignsTable)
    .where(and(eq(customerDesignsTable.customerId, customerId), eq(customerDesignsTable.tenantId, tenantId)))
    .orderBy(desc(customerDesignsTable.createdAt));

  res.json(rows.map(r => ({ ...r, createdAt: r.createdAt.toISOString() })));
});

router.post("/customers/:customerId/designs", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const customerId = parseInt(req.params["customerId"] ?? "");
  if (isNaN(customerId)) { res.status(400).json({ error: "Invalid customerId" }); return; }

  const { objectPath, title, tag, notes } = req.body as { objectPath: string; title: string; tag?: string; notes?: string };
  if (!objectPath || !title) { res.status(400).json({ error: "objectPath and title are required" }); return; }

  const [row] = await db
    .insert(customerDesignsTable)
    .values({ customerId, tenantId, objectPath, title, tag, notes })
    .returning();

  res.status(201).json({ ...row, createdAt: row.createdAt.toISOString() });
});

router.delete("/customers/:customerId/designs/:designId", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const customerId = parseInt(req.params["customerId"] ?? "");
  const designId = parseInt(req.params["designId"] ?? "");
  if (isNaN(customerId) || isNaN(designId)) { res.status(400).json({ error: "Invalid id" }); return; }

  await db
    .delete(customerDesignsTable)
    .where(and(eq(customerDesignsTable.id, designId), eq(customerDesignsTable.customerId, customerId), eq(customerDesignsTable.tenantId, tenantId)));

  res.status(204).end();
});

export default router;
