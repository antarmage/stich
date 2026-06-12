import { Router, type IRouter } from "express";
import { and, eq, sql, isNotNull } from "drizzle-orm";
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

router.get("/staff/rankings", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const allStaff = await db.select().from(staffTable).where(and(eq(staffTable.tenantId, tenantId), eq(staffTable.isActive, true)));

  const rankings = await Promise.all(allStaff.map(async s => {
    const [row] = await db.select({
      totalCompleted: sql<number>`count(case when status='delivered' then 1 end)::int`,
      currentAssigned: sql<number>`count(case when status NOT IN ('delivered','cancelled') then 1 end)::int`,
      onTimeFraction: sql<number>`
        round(
          (count(case when status='delivered'
            AND actual_completion_date IS NOT NULL
            AND promised_delivery_date IS NOT NULL
            AND actual_completion_date <= promised_delivery_date then 1 end)::float
          / nullif(count(case when status='delivered' then 1 end),0)
          )::numeric, 3
        )::float`,
      avgCompletionDays: sql<number>`
        round(avg(case when status='delivered' AND actual_completion_date IS NOT NULL
          then (actual_completion_date::date - created_at::date) end
        )::numeric, 1)::float`,
    }).from(ordersTable).where(and(eq(ordersTable.assignedStaffId, s.id), eq(ordersTable.tenantId, tenantId)));

    const onTimeRate = row?.onTimeFraction ?? 0;
    const totalCompleted = row?.totalCompleted ?? 0;
    const currentAssigned = row?.currentAssigned ?? 0;
    const utilization = Math.min(1, currentAssigned / 8);
    const productivityScore = Math.min(100,
      Math.round((onTimeRate * 50) + ((1 - utilization) * 20) + (totalCompleted > 10 ? 20 : totalCompleted * 2) + 10),
    );

    return {
      staffId: s.id,
      name: s.name,
      role: s.role,
      totalCompleted,
      currentAssigned,
      onTimeRate,
      avgCompletionDays: row?.avgCompletionDays ?? null,
      productivityScore,
      utilizationRate: Math.round(utilization * 100),
    };
  }));

  const sorted = rankings.sort((a, b) => b.productivityScore - a.productivityScore).map((r, i) => ({ ...r, rank: i + 1 }));
  res.json(sorted);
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

  const HOURS_PER_MONTH = 208; // 26 working days × 8 hours
  const { name, role, phone, email, isActive, monthlySalary, hourlyRate } = req.body as Partial<typeof staffTable.$inferInsert>;
  const derivedHourlyRate = monthlySalary !== undefined && monthlySalary > 0 ? monthlySalary / HOURS_PER_MONTH : hourlyRate;
  const [s] = await db.update(staffTable).set({
    ...(name ? { name } : {}),
    ...(role ? { role } : {}),
    ...(phone ? { phone } : {}),
    ...(email !== undefined ? { email } : {}),
    ...(isActive !== undefined ? { isActive } : {}),
    ...(monthlySalary !== undefined ? { monthlySalary } : {}),
    ...(derivedHourlyRate !== undefined ? { hourlyRate: derivedHourlyRate } : {}),
  }).where(eq(staffTable.id, id)).returning();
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

  const [stats] = await db.select({
    totalCompleted: sql<number>`count(case when status='delivered' then 1 end)::int`,
    currentAssigned: sql<number>`count(case when status NOT IN ('delivered','cancelled') then 1 end)::int`,
    avgCompletionDays: sql<number>`
      round(
        avg(case when status='delivered' AND actual_completion_date IS NOT NULL
          then (actual_completion_date::date - created_at::date)
          end
        )::numeric, 1
      )::float`,
    onTimeFraction: sql<number>`
      round(
        (count(case when status='delivered'
          AND actual_completion_date IS NOT NULL
          AND promised_delivery_date IS NOT NULL
          AND actual_completion_date <= promised_delivery_date then 1 end)::float
        / nullif(count(case when status='delivered' then 1 end),0)
        )::numeric, 3
      )::float`,
    earlyCompletionDays: sql<number>`
      round(
        avg(case when status='delivered'
          AND actual_completion_date IS NOT NULL
          AND promised_delivery_date IS NOT NULL
          AND actual_completion_date < promised_delivery_date
          then (promised_delivery_date::date - actual_completion_date::date)
          end
        )::numeric, 1
      )::float`,
    avgDelayDays: sql<number>`
      round(
        avg(case when status='delivered'
          AND actual_completion_date IS NOT NULL
          AND promised_delivery_date IS NOT NULL
          AND actual_completion_date > promised_delivery_date
          then (actual_completion_date::date - promised_delivery_date::date)
          end
        )::numeric, 1
      )::float`,
  }).from(ordersTable).where(and(eq(ordersTable.assignedStaffId, id), eq(ordersTable.tenantId, tenantId)));

  const totalCompleted = stats?.totalCompleted ?? 0;
  const onTimeRate = stats?.onTimeFraction ?? 0;
  const avgCompletionDays = stats?.avgCompletionDays ?? null;
  const currentAssigned = stats?.currentAssigned ?? 0;
  const utilization = Math.min(1, currentAssigned / 8);
  const productivityScore = Math.round(
    (onTimeRate * 50) + ((1 - utilization) * 20) + (totalCompleted > 10 ? 20 : totalCompleted * 2) + 10,
  );

  res.json({
    staffId: s.id,
    name: s.name,
    role: s.role,
    totalCompleted,
    currentAssigned,
    avgCompletionDays,
    avgDelayDays: stats?.avgDelayDays ?? null,
    avgEarlyCompletionDays: stats?.earlyCompletionDays ?? null,
    onTimeRate,
    reworkRate: null,
    productivityScore: Math.min(100, productivityScore),
    utilizationRate: Math.round(utilization * 100),
  });
});

export default router;
