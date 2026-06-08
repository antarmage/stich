import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import { db, pricingRulesTable } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";

const router: IRouter = Router();
router.use(requireAuth);

router.get("/pricing", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const rules = await db
    .select()
    .from(pricingRulesTable)
    .where(eq(pricingRulesTable.tenantId, tenantId));
  res.json(rules);
});

router.put("/pricing", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const items = req.body as Array<{ garmentType: string; orderType: string; basePrice: number }>;

  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: "Body must be a non-empty array of pricing rules" });
    return;
  }

  const saved: typeof pricingRulesTable.$inferSelect[] = [];

  for (const item of items) {
    const { garmentType, orderType, basePrice } = item;
    if (!garmentType || !orderType || typeof basePrice !== "number") continue;

    const existing = await db
      .select()
      .from(pricingRulesTable)
      .where(
        and(
          eq(pricingRulesTable.tenantId, tenantId),
          eq(pricingRulesTable.garmentType, garmentType),
          eq(pricingRulesTable.orderType, orderType)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      const [updated] = await db
        .update(pricingRulesTable)
        .set({ basePrice })
        .where(eq(pricingRulesTable.id, existing[0].id))
        .returning();
      saved.push(updated);
    } else {
      const [created] = await db
        .insert(pricingRulesTable)
        .values({ tenantId, garmentType, orderType, basePrice })
        .returning();
      saved.push(created);
    }
  }

  res.json(saved);
});

export default router;
