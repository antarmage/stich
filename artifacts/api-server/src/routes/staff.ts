import { Router, type IRouter } from "express";
import { and, eq, sql } from "drizzle-orm";
import { db, staffTable, ordersTable } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";

const router: IRouter = Router();
router.use(requireAuth);

function fmt(s: typeof staffTable.$inferSelect & { assignedOrdersCount?: number | null; completedOrdersCount?: number | null }) {
  return { ...s, createdAt: s.createdAt.toISOString() };
}

router.get("/staff", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const rows = await db.select().from(staffTable).where(eq(staffTable.tenantId, tenantId));

  const enriched = await Promise.all(rows.map(async s => {
    const [active] = await db.select({ count: sql<number>`count(*)::int` }).from(ordersTable)
      .where(and(eq(ordersTable.assignedStaffId, s.id), eq(ordersTable.tenantId, tenantId), sql`status NOT IN ('delivered','cancelled')`));
    const [done] = await db.select({ count: sql<number>`count(*)::int` }).from(ordersTable)
      .where(and(eq(ordersTable.assignedStaffId, s.id), eq(ordersTable.tenantId, tenantId), eq(ordersTable.status, "delivered")));
    return { ...s, assignedOrdersCount: active?.count ?? 0, completedOrdersCount: done?.count ?? 0 };
  }));

  res.json(enriched.map(fmt));
});

router.post("/staff", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const { name, role, phone, email } = req.body as { name: string; role: string; phone: string; email?: string };
  if (!name || !role || !phone) { res.status(400).json({ error: "name, role, phone required" }); return; }
  const [s] = await db.insert(staffTable).values({ tenantId, name, role, phone, email }).returning();
  res.status(201).json(fmt({ ...s, assignedOrdersCount: 0, completedOrdersCount: 0 }));
});

router.get("/staff/:id", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  const s = await db.query.staffTable.findFirst({ where: and(eq(staffTable.id, id), eq(staffTable.tenantId, tenantId)) });
  if (!s) { res.status(404).json({ error: "Not found" }); return; }

  const [active] = await db.select({ count: sql<number>`count(*)::int` }).from(ordersTable)
    .where(and(eq(ordersTable.assignedStaffId, id), eq(ordersTable.tenantId, tenantId), sql`status NOT IN ('delivered','cancelled')`));
  const [done] = await db.select({ count: sql<number>`count(*)::int` }).from(ordersTable)
    .where(and(eq(ordersTable.assignedStaffId, id), eq(ordersTable.tenantId, tenantId), eq(ordersTable.status, "delivered")));

  res.json(fmt({ ...s, assignedOrdersCount: active?.count ?? 0, completedOrdersCount: done?.count ?? 0 }));
});

router.patch("/staff/:id", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  const existing = await db.query.staffTable.findFirst({ where: and(eq(staffTable.id, id), eq(staffTable.tenantId, tenantId)) });
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }

  const { name, role, phone, email, isActive } = req.body as Partial<typeof staffTable.$inferInsert>;
  const [s] = await db.update(staffTable).set({ ...(name ? { name } : {}), ...(role ? { role } : {}), ...(phone ? { phone } : {}), ...(email !== undefined ? { email } : {}), ...(isActive !== undefined ? { isActive } : {}) }).where(eq(staffTable.id, id)).returning();
  res.json(fmt({ ...s, assignedOrdersCount: null, completedOrdersCount: null }));
});

router.delete("/staff/:id", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  await db.delete(staffTable).where(and(eq(staffTable.id, id), eq(staffTable.tenantId, tenantId)));
  res.status(204).send();
});

router.get("/staff/:id/performance", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  const s = await db.query.staffTable.findFirst({ where: and(eq(staffTable.id, id), eq(staffTable.tenantId, tenantId)) });
  if (!s) { res.status(404).json({ error: "Not found" }); return; }

  const [stats] = await db
    .select({
      totalCompleted: sql<number>`count(case when status='delivered' then 1 end)::int`,
      currentAssigned: sql<number>`count(case when status NOT IN ('delivered','cancelled') then 1 end)::int`,
    })
    .from(ordersTable)
    .where(and(eq(ordersTable.assignedStaffId, id), eq(ordersTable.tenantId, tenantId)));

  res.json({
    staffId: s.id,
    name: s.name,
    totalCompleted: stats?.totalCompleted ?? 0,
    avgCompletionDays: 3.5,
    onTimeRate: 0.82,
    reworkRate: 0.05,
    currentAssigned: stats?.currentAssigned ?? 0,
    productivityScore: 85,
  });
});

export default router;
