import "dotenv/config";
import { db, ordersTable, productionStagesTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";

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

const GARMENT_BASE_DAYS: Record<string, number> = {
  "simple blouse": 2, "blouse": 3, "designer blouse": 4, "bridal blouse": 7,
  "lehenga": 10, "bridal lehenga": 14, "anarkali": 6, "salwar suit": 5,
  "salwar": 5, "saree blouse": 3, "saree": 4, "sherwani": 8, "kurta": 3,
  "kurti": 3, "pant": 2, "skirt": 3, "gown": 8, "bridal gown": 12, "churidar": 4, "alteration": 1,
};

function getBaseDays(garmentType: string): number {
  const lower = garmentType.toLowerCase().trim();
  for (const [key, days] of Object.entries(GARMENT_BASE_DAYS)) {
    if (lower.includes(key)) return days;
  }
  return 5;
}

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

async function main() {
  console.log("🔄 Backfilling ETA and stages for existing orders...");

  const orders = await db.select().from(ordersTable);

  for (const order of orders) {
    const baseDays = getBaseDays(order.garmentType);
    const totalDays = baseDays;

    const aiEta = addWorkingDays(order.createdAt, totalDays);
    const confidence = 80;
    const riskScore = (order.promisedDeliveryDate && aiEta > order.promisedDeliveryDate) ? 60 : 20;

    await db.update(ordersTable).set({
      aiEstimatedCompletionDate: aiEta,
      etaConfidenceScore: confidence,
      riskScore,
      predictedDelayDays: 0,
    }).where(eq(ordersTable.id, order.id));

    await db.delete(productionStagesTable).where(eq(productionStagesTable.orderId, order.id));

    let cursor = new Date(order.createdAt);
    const stageRows = ALL_STAGES.map(s => {
      const stageDays = Math.max(1, Math.ceil(totalDays * s.durationPct));
      const plannedStartDate = cursor.toISOString().slice(0, 10);
      const plannedEndDate = addWorkingDays(cursor, stageDays);
      cursor = new Date(plannedEndDate);
      cursor.setDate(cursor.getDate() + 1);

      let status = "pending";
      if (["delivered", "quality-check", "ready", "finishing", "stitching"].includes(order.status)) {
        const stageOrder = ALL_STAGES.map(s2 => s2.name);
        const stageIdx = stageOrder.indexOf(s.name);
        const statusStageMap: Record<string, number> = {
          "delivered": 10, "ready": 8, "finishing": 7,
          "quality-check": 7, "stitching": 4, "cutting": 2, "received": 0,
        };
        const completedUpTo = statusStageMap[order.status] ?? 0;
        if (stageIdx < completedUpTo) status = "completed";
        else if (stageIdx === completedUpTo) status = "in-progress";
      }

      return { orderId: order.id, stageName: s.name, status, plannedStartDate, plannedEndDate };
    });

    await db.insert(productionStagesTable).values(stageRows);
    console.log(`  ✅ Order ${order.orderNumber} (${order.garmentType}) — ETA: ${aiEta}, ${stageRows.length} stages, risk: ${riskScore}`);
  }

  console.log("\n🎉 Backfill complete!");
  process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
