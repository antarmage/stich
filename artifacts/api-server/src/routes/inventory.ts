import { Router, type IRouter } from "express";
import { and, eq, lte, sql } from "drizzle-orm";
import { db, inventoryItemsTable, inventoryTransactionsTable } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";

const router: IRouter = Router();
router.use(requireAuth);

function fmt(i: typeof inventoryItemsTable.$inferSelect) {
  return { ...i, createdAt: i.createdAt.toISOString() };
}

router.get("/inventory/low-stock", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const rows = await db.select().from(inventoryItemsTable)
    .where(and(eq(inventoryItemsTable.tenantId, tenantId), sql`reorder_level IS NOT NULL AND quantity <= reorder_level`));
  res.json(rows.map(fmt));
});

router.get("/inventory", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const type = req.query["type"] as string | undefined;
  const lowStock = req.query["lowStock"] === "true";

  let rows = await db.select().from(inventoryItemsTable).where(eq(inventoryItemsTable.tenantId, tenantId));
  if (type) rows = rows.filter(r => r.type === type);
  if (lowStock) rows = rows.filter(r => r.reorderLevel != null && r.quantity <= r.reorderLevel);

  res.json(rows.map(fmt));
});

router.post("/inventory/bulk", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const items = req.body as Array<typeof inventoryItemsTable.$inferInsert>;
  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: "Expected a non-empty array of items" });
    return;
  }
  const invalid = items.findIndex(i => !i.name || !i.type || !i.unit);
  if (invalid !== -1) {
    res.status(400).json({ error: `Row ${invalid + 1}: name, type, unit are required` });
    return;
  }
  const rows = await db.insert(inventoryItemsTable)
    .values(items.map(i => ({ tenantId, name: i.name, type: i.type, unit: i.unit, quantity: i.quantity ?? 0, reorderLevel: i.reorderLevel, costPerUnit: i.costPerUnit, supplier: i.supplier })))
    .returning();
  res.status(201).json({ inserted: rows.length, items: rows.map(fmt) });
});

router.post("/inventory", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const { name, type, unit, quantity, reorderLevel, costPerUnit, supplier } = req.body as typeof inventoryItemsTable.$inferInsert;
  if (!name || !type || !unit) { res.status(400).json({ error: "name, type, unit required" }); return; }
  const [item] = await db.insert(inventoryItemsTable).values({ tenantId, name, type, unit, quantity: quantity ?? 0, reorderLevel, costPerUnit, supplier }).returning();
  res.status(201).json(fmt(item));
});

router.get("/inventory/:id", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  const item = await db.query.inventoryItemsTable.findFirst({ where: and(eq(inventoryItemsTable.id, id), eq(inventoryItemsTable.tenantId, tenantId)) });
  if (!item) { res.status(404).json({ error: "Not found" }); return; }
  res.json(fmt(item));
});

router.patch("/inventory/:id", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  const existing = await db.query.inventoryItemsTable.findFirst({ where: and(eq(inventoryItemsTable.id, id), eq(inventoryItemsTable.tenantId, tenantId)) });
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  const fields = req.body as Partial<typeof inventoryItemsTable.$inferInsert>;
  const [item] = await db.update(inventoryItemsTable).set(fields).where(eq(inventoryItemsTable.id, id)).returning();
  res.json(fmt(item));
});

router.post("/inventory/transactions", async (req, res): Promise<void> => {
  const { inventoryItemId, transactionType, quantity, notes, orderId } = req.body as { inventoryItemId: number; transactionType: string; quantity: number; notes?: string; orderId?: number };
  if (!inventoryItemId || !transactionType || quantity == null) { res.status(400).json({ error: "inventoryItemId, transactionType, quantity required" }); return; }

  const [txn] = await db.insert(inventoryTransactionsTable).values({ inventoryItemId, transactionType, quantity, notes, orderId }).returning();

  const delta = transactionType === "out" ? -quantity : quantity;
  await db.update(inventoryItemsTable).set({ quantity: sql`quantity + ${delta}` }).where(eq(inventoryItemsTable.id, inventoryItemId));

  res.status(201).json({ ...txn, createdAt: txn.createdAt.toISOString() });
});

export default router;
