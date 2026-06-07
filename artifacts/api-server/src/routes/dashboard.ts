import { Router, type IRouter } from "express";
import { and, eq, gte, lt, sql, desc } from "drizzle-orm";
import { db, ordersTable, customersTable, staffTable, inventoryItemsTable, invoicesTable, activityLogTable } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";

const router: IRouter = Router();
router.use(requireAuth);

router.get("/dashboard/summary", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;

  const today = new Date().toISOString().slice(0, 10);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);

  const [customerCount] = await db.select({ count: sql<number>`count(*)::int` }).from(customersTable).where(eq(customersTable.tenantId, tenantId));

  const [orderStats] = await db.select({
    active: sql<number>`count(case when status NOT IN ('delivered','cancelled') then 1 end)::int`,
    pending: sql<number>`count(case when status = 'received' then 1 end)::int`,
    overdue: sql<number>`count(case when status NOT IN ('delivered','cancelled') AND promised_delivery_date IS NOT NULL AND promised_delivery_date < ${today} then 1 end)::int`,
    atRisk: sql<number>`count(case when risk_score > 50 AND status NOT IN ('delivered','cancelled') then 1 end)::int`,
  }).from(ordersTable).where(eq(ordersTable.tenantId, tenantId));

  const [todayRev] = await db.select({ rev: sql<number>`coalesce(sum(amount),0)::float` })
    .from(invoicesTable)
    .where(and(eq(invoicesTable.tenantId, tenantId), gte(invoicesTable.createdAt, new Date(today))));

  const [monthRev] = await db.select({ rev: sql<number>`coalesce(sum(paid_amount),0)::float` })
    .from(invoicesTable)
    .where(and(eq(invoicesTable.tenantId, tenantId), gte(invoicesTable.createdAt, new Date(monthStart))));

  const [lowStock] = await db.select({ count: sql<number>`count(*)::int` })
    .from(inventoryItemsTable)
    .where(and(eq(inventoryItemsTable.tenantId, tenantId), sql`reorder_level IS NOT NULL AND quantity <= reorder_level`));

  const [staffCount] = await db.select({ count: sql<number>`count(*)::int` }).from(staffTable).where(and(eq(staffTable.tenantId, tenantId), eq(staffTable.isActive, true)));

  res.json({
    totalCustomers: customerCount?.count ?? 0,
    activeOrders: orderStats?.active ?? 0,
    pendingOrders: orderStats?.pending ?? 0,
    overdueOrders: orderStats?.overdue ?? 0,
    todayRevenue: todayRev?.rev ?? 0,
    monthRevenue: monthRev?.rev ?? 0,
    lowStockCount: lowStock?.count ?? 0,
    staffCount: staffCount?.count ?? 0,
    ordersAtRiskCount: orderStats?.atRisk ?? 0,
    avgDeliveryAccuracy: null,
  });
});

router.get("/dashboard/orders-at-risk", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const today = new Date().toISOString().slice(0, 10);

  const rows = await db.select().from(ordersTable).where(
    and(
      eq(ordersTable.tenantId, tenantId),
      sql`status NOT IN ('delivered','cancelled')`,
      sql`promised_delivery_date IS NOT NULL AND promised_delivery_date <= ${today}`,
    ),
  ).orderBy(ordersTable.promisedDeliveryDate).limit(10);

  const enriched = await Promise.all(rows.map(async o => {
    const c = await db.query.customersTable.findFirst({ where: eq(customersTable.id, o.customerId) });
    return { ...o, customerName: c?.name ?? "", customerPhone: c?.phone ?? null, assignedStaffName: null, createdAt: o.createdAt.toISOString() };
  }));

  res.json(enriched);
});

router.get("/dashboard/recent-activity", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const rows = await db.select().from(activityLogTable).where(eq(activityLogTable.tenantId, tenantId)).orderBy(desc(activityLogTable.createdAt)).limit(20);
  res.json(rows.map(r => ({ ...r, timestamp: r.createdAt.toISOString() })));
});

router.get("/dashboard/worker-capacity", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const staffList = await db.select().from(staffTable).where(and(eq(staffTable.tenantId, tenantId), eq(staffTable.isActive, true)));

  const result = await Promise.all(staffList.map(async s => {
    const [assigned] = await db.select({ count: sql<number>`count(*)::int` }).from(ordersTable)
      .where(and(eq(ordersTable.assignedStaffId, s.id), eq(ordersTable.tenantId, tenantId), sql`status NOT IN ('delivered','cancelled')`));
    const [completed] = await db.select({ count: sql<number>`count(*)::int` }).from(ordersTable)
      .where(and(eq(ordersTable.assignedStaffId, s.id), eq(ordersTable.tenantId, tenantId), eq(ordersTable.status, "delivered")));
    return {
      staffId: s.id,
      name: s.name,
      role: s.role,
      assignedOrders: assigned?.count ?? 0,
      completedOrders: completed?.count ?? 0,
      capacity: 8,
    };
  }));

  res.json(result);
});

router.get("/dashboard/revenue-trend", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;

  const rows = await db.select({
    month: sql<string>`to_char(created_at, 'Mon YY')`,
    revenue: sql<number>`coalesce(sum(paid_amount),0)::float`,
    orderCount: sql<number>`count(*)::int`,
  })
    .from(invoicesTable)
    .where(and(eq(invoicesTable.tenantId, tenantId), gte(invoicesTable.createdAt, sql`now() - interval '6 months'`)))
    .groupBy(sql`to_char(created_at, 'Mon YY'), date_trunc('month', created_at)`)
    .orderBy(sql`date_trunc('month', created_at)`);

  res.json(rows);
});

export default router;
