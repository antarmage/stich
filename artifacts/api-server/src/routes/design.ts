import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import { db, ordersTable, designAgreementsTable } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";

const router: IRouter = Router();
router.use(requireAuth);

function fmt(d: typeof designAgreementsTable.$inferSelect) {
  return {
    ...d,
    boutiqueSignedAt: d.boutiqueSignedAt?.toISOString() ?? null,
    customerSignedAt: d.customerSignedAt?.toISOString() ?? null,
    createdAt: d.createdAt.toISOString(),
    updatedAt: d.updatedAt.toISOString(),
  };
}

router.get("/orders/:id/design", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  const order = await db.query.ordersTable.findFirst({ where: and(eq(ordersTable.id, id), eq(ordersTable.tenantId, tenantId)) });
  if (!order) { res.status(404).json({ error: "Order not found" }); return; }

  const design = await db.query.designAgreementsTable.findFirst({
    where: and(eq(designAgreementsTable.orderId, id), eq(designAgreementsTable.tenantId, tenantId)),
  });
  if (!design) { res.status(404).json({ error: "No design agreement yet" }); return; }
  res.json(fmt(design));
});

router.put("/orders/:id/design", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  const order = await db.query.ordersTable.findFirst({ where: and(eq(ordersTable.id, id), eq(ordersTable.tenantId, tenantId)) });
  if (!order) { res.status(404).json({ error: "Order not found" }); return; }

  const { fabricType, fabricColor, styleNotes, embellishments, liningDetails, colorPalette, designNotes } = req.body as {
    fabricType?: string; fabricColor?: string; styleNotes?: string; embellishments?: string;
    liningDetails?: string; colorPalette?: string; designNotes?: string;
  };

  const patch = {
    ...(fabricType !== undefined ? { fabricType } : {}),
    ...(fabricColor !== undefined ? { fabricColor } : {}),
    ...(styleNotes !== undefined ? { styleNotes } : {}),
    ...(embellishments !== undefined ? { embellishments } : {}),
    ...(liningDetails !== undefined ? { liningDetails } : {}),
    ...(colorPalette !== undefined ? { colorPalette } : {}),
    ...(designNotes !== undefined ? { designNotes } : {}),
    updatedAt: new Date(),
  };

  const existing = await db.query.designAgreementsTable.findFirst({
    where: and(eq(designAgreementsTable.orderId, id), eq(designAgreementsTable.tenantId, tenantId)),
  });

  if (existing) {
    if (existing.status === "agreed") { res.status(400).json({ error: "Design already agreed — cannot edit" }); return; }
    const [updated] = await db.update(designAgreementsTable).set(patch).where(eq(designAgreementsTable.id, existing.id)).returning();
    res.json(fmt(updated));
  } else {
    const [created] = await db.insert(designAgreementsTable).values({ orderId: id, tenantId, status: "draft", ...patch }).returning();
    res.status(201).json(fmt(created));
  }
});

router.patch("/orders/:id/design/boutique-approve", async (req, res): Promise<void> => {
  const { tenantId, name } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  const design = await db.query.designAgreementsTable.findFirst({
    where: and(eq(designAgreementsTable.orderId, id), eq(designAgreementsTable.tenantId, tenantId)),
  });
  if (!design) { res.status(404).json({ error: "No design agreement found" }); return; }
  if (design.status === "agreed") { res.status(400).json({ error: "Already agreed" }); return; }

  const [updated] = await db.update(designAgreementsTable).set({
    status: "boutique_approved",
    boutiqueSignedAt: new Date(),
    boutiqueSignedBy: name,
    revisionNotes: null,
    updatedAt: new Date(),
  }).where(eq(designAgreementsTable.id, design.id)).returning();
  res.json(fmt(updated));
});

router.patch("/orders/:id/design/customer-approve", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  const { customerName } = req.body as { customerName: string };
  if (!customerName?.trim()) { res.status(400).json({ error: "customerName required" }); return; }

  const design = await db.query.designAgreementsTable.findFirst({
    where: and(eq(designAgreementsTable.orderId, id), eq(designAgreementsTable.tenantId, tenantId)),
  });
  if (!design) { res.status(404).json({ error: "No design agreement found" }); return; }
  if (design.status !== "boutique_approved") { res.status(400).json({ error: "Boutique must approve first" }); return; }

  const [updated] = await db.update(designAgreementsTable).set({
    status: "agreed",
    customerSignedAt: new Date(),
    customerSignedByName: customerName.trim(),
    updatedAt: new Date(),
  }).where(eq(designAgreementsTable.id, design.id)).returning();
  res.json(fmt(updated));
});

router.patch("/orders/:id/design/request-revision", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  const { revisionNotes } = req.body as { revisionNotes: string };
  if (!revisionNotes?.trim()) { res.status(400).json({ error: "revisionNotes required" }); return; }

  const design = await db.query.designAgreementsTable.findFirst({
    where: and(eq(designAgreementsTable.orderId, id), eq(designAgreementsTable.tenantId, tenantId)),
  });
  if (!design) { res.status(404).json({ error: "No design agreement found" }); return; }
  if (design.status === "agreed") { res.status(400).json({ error: "Already agreed — cannot request revision" }); return; }

  const [updated] = await db.update(designAgreementsTable).set({
    status: "revision_requested",
    revisionNotes: revisionNotes.trim(),
    boutiqueSignedAt: null,
    boutiqueSignedBy: null,
    customerSignedAt: null,
    customerSignedByName: null,
    updatedAt: new Date(),
  }).where(eq(designAgreementsTable.id, design.id)).returning();
  res.json(fmt(updated));
});

export default router;
