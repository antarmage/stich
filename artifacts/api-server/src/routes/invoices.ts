import { Router, type IRouter } from "express";
import { and, eq, sql } from "drizzle-orm";
import { db, invoicesTable, invoiceLineItemsTable, invoicePaymentsTable, customersTable, activityLogTable } from "@workspace/db";
import {
  UpdateInvoiceParams,
  UpdateInvoiceBody,
  UpdateInvoiceResponse,
  GetInvoiceParams,
  GetInvoiceResponse,
  ListInvoicesQueryParams,
  ListInvoicesResponse,
  CreateInvoiceBody,
} from "@workspace/api-zod";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";

const router: IRouter = Router();
router.use(requireAuth);

function computeTotals(subtotal: number, discount: number, gstRate: number) {
  const base = subtotal - discount;
  const gstAmount = base > 0 ? (base * gstRate) / 100 : 0;
  const total = base + gstAmount;
  return { gstAmount, total };
}

async function fetchInvoiceWithRelations(id: number) {
  return db.query.invoicesTable.findFirst({
    where: eq(invoicesTable.id, id),
    with: { items: true, payments: true },
  });
}

function formatInvoice(inv: typeof invoicesTable.$inferSelect & {
  items?: Array<{ id: number; description: string; quantity: number; unitPrice: number; total: number }>;
  payments?: Array<{ id: number; invoiceId: number; amount: number; paymentMode: string; reference: string | null; notes: string | null; createdAt: Date }>;
}) {
  return {
    ...inv,
    createdAt: inv.createdAt.toISOString(),
    payments: inv.payments?.map(p => ({ ...p, createdAt: p.createdAt.toISOString() })),
  };
}

router.get("/invoices", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const query = ListInvoicesQueryParams.safeParse(req.query);
  if (!query.success) { res.status(400).json({ error: query.error.message }); return; }

  const { status, customerId, page = 1, limit = 20 } = query.data;
  const offset = (page - 1) * limit;

  let rows = await db.select().from(invoicesTable)
    .where(eq(invoicesTable.tenantId, tenantId))
    .orderBy(invoicesTable.createdAt)
    .limit(limit)
    .offset(offset);

  if (status) rows = rows.filter(r => r.status === status);
  if (customerId) rows = rows.filter(r => r.customerId === customerId);

  res.json(ListInvoicesResponse.parse({ data: rows.map(r => ({ ...r, createdAt: r.createdAt.toISOString() })), total: rows.length, page, limit }));
});

router.get("/invoices/:id", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const params = GetInvoiceParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const inv = await fetchInvoiceWithRelations(params.data.id);
  if (!inv || inv.tenantId !== tenantId) { res.status(404).json({ error: "Invoice not found" }); return; }

  res.json(GetInvoiceResponse.parse(formatInvoice(inv)));
});

router.post("/invoices", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const parsed = CreateInvoiceBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const { customerId, orderId, discount = 0, gstRate = 0, dueDate, notes, items } = parsed.data;

  const customer = await db.query.customersTable.findFirst({ where: and(eq(customersTable.id, customerId), eq(customersTable.tenantId, tenantId)) });
  if (!customer) { res.status(404).json({ error: "Customer not found" }); return; }

  const subtotal = items.reduce((s, it) => s + it.quantity * it.unitPrice, 0);
  const { gstAmount, total } = computeTotals(subtotal, discount, gstRate);

  const [countRow] = await db.select({ count: sql<number>`count(*)::int` }).from(invoicesTable).where(eq(invoicesTable.tenantId, tenantId));
  const invoiceNumber = `INV-${new Date().getFullYear()}-${String((countRow?.count ?? 0) + 1).padStart(4, "0")}`;

  const [invoice] = await db.insert(invoicesTable).values({
    tenantId, invoiceNumber, customerId, customerName: customer.name,
    orderId: orderId ?? null, status: "draft", subtotal, discount, gstRate, gstAmount, total,
    paidAmount: 0, dueAmount: total, dueDate: dueDate ?? null, notes: notes ?? null,
  }).returning();

  if (items.length > 0) {
    await db.insert(invoiceLineItemsTable).values(items.map(it => ({
      invoiceId: invoice.id, description: it.description, quantity: it.quantity,
      unitPrice: it.unitPrice, total: it.quantity * it.unitPrice,
    })));
  }

  await db.insert(activityLogTable).values({ tenantId, type: "invoice_created", description: `Invoice ${invoiceNumber} created for ${customer.name}`, entityId: invoice.id, entityType: "invoice", customerName: customer.name });

  const full = await fetchInvoiceWithRelations(invoice.id);
  res.status(201).json(GetInvoiceResponse.parse(formatInvoice(full!)));
});

router.patch("/invoices/:id", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const params = UpdateInvoiceParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const parsed = UpdateInvoiceBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const current = await db.query.invoicesTable.findFirst({ where: and(eq(invoicesTable.id, params.data.id), eq(invoicesTable.tenantId, tenantId)) });
  if (!current) { res.status(404).json({ error: "Invoice not found" }); return; }
  if (current.status === "paid") { res.status(422).json({ error: "Invoice is fully paid and cannot be edited" }); return; }

  const discount = parsed.data.discount ?? current.discount;
  const gstRate = parsed.data.gstRate ?? current.gstRate;
  const { gstAmount, total } = computeTotals(current.subtotal, discount, gstRate);
  const dueAmount = total - current.paidAmount;

  const [updated] = await db.update(invoicesTable).set({
    discount, gstRate, gstAmount, total, dueAmount,
    ...(parsed.data.dueDate !== undefined ? { dueDate: parsed.data.dueDate } : {}),
    ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
    ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
  }).where(eq(invoicesTable.id, params.data.id)).returning();

  const full = await fetchInvoiceWithRelations(updated.id);
  res.json(UpdateInvoiceResponse.parse(formatInvoice(full!)));
});

router.post("/invoices/:id/payments", async (req, res): Promise<void> => {
  const { tenantId } = (req as unknown as AuthRequest).user;
  const id = parseInt(req.params["id"] ?? "");
  const { amount, paymentMode, reference, notes } = req.body as { amount: number; paymentMode: string; reference?: string; notes?: string };

  if (!amount || !paymentMode) { res.status(400).json({ error: "amount and paymentMode required" }); return; }

  const inv = await db.query.invoicesTable.findFirst({ where: and(eq(invoicesTable.id, id), eq(invoicesTable.tenantId, tenantId)) });
  if (!inv) { res.status(404).json({ error: "Invoice not found" }); return; }

  const [payment] = await db.insert(invoicePaymentsTable).values({ invoiceId: id, amount, paymentMode, reference, notes }).returning();

  const newPaid = inv.paidAmount + amount;
  const newDue = inv.total - newPaid;
  const newStatus = newDue <= 0 ? "paid" : "partial";
  await db.update(invoicesTable).set({ paidAmount: newPaid, dueAmount: Math.max(0, newDue), status: newStatus }).where(eq(invoicesTable.id, id));

  await db.insert(activityLogTable).values({ tenantId, type: "payment_received", description: `Payment of ₹${amount} received for invoice ${inv.invoiceNumber}`, entityId: id, entityType: "invoice", customerName: inv.customerName });

  res.status(201).json({ ...payment, createdAt: payment.createdAt.toISOString() });
});

export default router;
