import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, ordersTable, customersTable, productionStagesTable } from "@workspace/db";

const router: IRouter = Router();

const STATUS_PROGRESS: Record<string, number> = {
  received: 10,
  cutting: 25,
  stitching: 50,
  finishing: 70,
  "quality-check": 85,
  ready: 95,
  delivered: 100,
  cancelled: 0,
};

router.get("/track/:orderNumber", async (req, res): Promise<void> => {
  const { orderNumber } = req.params;
  if (!orderNumber) { res.status(400).json({ error: "orderNumber required" }); return; }

  const order = await db.query.ordersTable.findFirst({
    where: eq(ordersTable.orderNumber, orderNumber),
    with: { customer: true, stages: true },
  });

  if (!order) { res.status(404).json({ error: "Order not found" }); return; }

  const stages = order.stages.map(s => ({
    id: s.id,
    orderId: s.orderId,
    stageName: s.stageName,
    status: s.status,
    plannedStartDate: s.plannedStartDate ?? null,
    plannedEndDate: s.plannedEndDate ?? null,
    actualStartDate: s.actualStartDate ?? null,
    actualEndDate: s.actualEndDate ?? null,
    startedAt: s.startedAt ? s.startedAt.toISOString() : null,
    completedAt: s.completedAt ? s.completedAt.toISOString() : null,
    assignedStaffId: s.assignedStaffId ?? null,
    assignedStaffName: null,
    notes: s.notes ?? null,
  }));

  const today = new Date().toISOString().slice(0, 10);
  const isOverdue = order.promisedDeliveryDate && order.status !== "delivered" && order.promisedDeliveryDate < today;

  res.json({
    orderNumber: order.orderNumber,
    customerName: order.customer?.name ?? "",
    garmentType: order.garmentType,
    status: order.status,
    progressPercent: STATUS_PROGRESS[order.status] ?? 0,
    promisedDeliveryDate: order.promisedDeliveryDate ?? null,
    estimatedCompletionDate: order.workerEstimatedCompletionDate ?? order.aiEstimatedCompletionDate ?? null,
    stages,
    riskLevel: isOverdue ? "high" : order.riskScore && order.riskScore > 70 ? "medium" : "low",
  });
});

export default router;
