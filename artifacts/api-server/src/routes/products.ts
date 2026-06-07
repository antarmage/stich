import { Router, type IRouter } from "express";
import { and, eq, ilike, sql } from "drizzle-orm";
import { db, productsTable } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";

const router: IRouter = Router();
router.use(requireAuth);

function fmt(p: typeof productsTable.$inferSelect) {
  return { ...p, createdAt: p.createdAt.toISOString() };
}

router.get("/products", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const search = req.query["search"] as string | undefined;
  const category = req.query["category"] as string | undefined;
  const lowStock = req.query["lowStock"] === "true";
  const page = Math.max(1, parseInt(String(req.query["page"] ?? "1")));
  const limit = Math.min(100, parseInt(String(req.query["limit"] ?? "20")));

  let rows = await db.select().from(productsTable).where(eq(productsTable.tenantId, tenantId));
  if (search) rows = rows.filter(r => r.name.toLowerCase().includes(search.toLowerCase()));
  if (category) rows = rows.filter(r => r.category === category);
  if (lowStock) rows = rows.filter(r => r.reorderLevel != null && r.stockQuantity <= r.reorderLevel);

  const total = rows.length;
  const data = rows.slice((page - 1) * limit, page * limit);
  res.json({ data: data.map(fmt), total, page, limit });
});

router.post("/products", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const body = req.body as typeof productsTable.$inferInsert;
  if (!body.name || !body.category || !body.sku) { res.status(400).json({ error: "name, category, sku required" }); return; }
  const [p] = await db.insert(productsTable).values({ ...body, tenantId }).returning();
  res.status(201).json(fmt(p));
});

router.get("/products/:id", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  const p = await db.query.productsTable.findFirst({ where: and(eq(productsTable.id, id), eq(productsTable.tenantId, tenantId)) });
  if (!p) { res.status(404).json({ error: "Not found" }); return; }
  res.json(fmt(p));
});

router.patch("/products/:id", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  const existing = await db.query.productsTable.findFirst({ where: and(eq(productsTable.id, id), eq(productsTable.tenantId, tenantId)) });
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }
  const [p] = await db.update(productsTable).set(req.body as Partial<typeof productsTable.$inferInsert>).where(eq(productsTable.id, id)).returning();
  res.json(fmt(p));
});

router.delete("/products/:id", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  await db.delete(productsTable).where(and(eq(productsTable.id, id), eq(productsTable.tenantId, tenantId)));
  res.status(204).send();
});

export default router;
