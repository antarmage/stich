import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, invoicesTable, invoiceLineItemsTable, invoicePaymentsTable } from "@workspace/db";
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

const router: IRouter = Router();

function computeTotals(subtotal: number, discount: number, gstRate: number) {
  const discountedBase = subtotal - discount;
  const gstAmount = discountedBase > 0 ? (discountedBase * gstRate) / 100 : 0;
  const total = discountedBase + gstAmount;
  return { gstAmount, total };
}

async function fetchInvoiceWithRelations(id: number) {
  const invoice = await db.query.invoicesTable.findFirst({
    where: eq(invoicesTable.id, id),
    with: {
      items: true,
      payments: true,
    },
  });
  return invoice;
}

function formatInvoice(inv: {
  id: number;
  invoiceNumber: string;
  customerId: number;
  customerName: string;
  orderId: number | null;
  status: string;
  subtotal: number;
  discount: number;
  gstAmount: number;
  total: number;
  paidAmount: number;
  dueAmount: number;
  dueDate: string | null;
  notes: string | null;
  createdAt: Date;
  items?: Array<{ id: number; description: string; quantity: number; unitPrice: number; total: number }>;
  payments?: Array<{ id: number; invoiceId: number; amount: number; paymentMode: string; reference: string | null; notes: string | null; createdAt: Date }>;
}) {
  return {
    ...inv,
    createdAt: inv.createdAt.toISOString(),
    payments: inv.payments?.map(p => ({
      ...p,
      createdAt: p.createdAt.toISOString(),
    })),
  };
}

router.get("/invoices", async (req, res): Promise<void> => {
  const query = ListInvoicesQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const { status, customerId, page = 1, limit = 20 } = query.data;
  const offset = (page - 1) * limit;

  let baseQuery = db.select().from(invoicesTable);

  const rows = await (baseQuery as typeof baseQuery)
    .$dynamic()
    .limit(limit)
    .offset(offset)
    .orderBy(invoicesTable.createdAt);

  const filtered = rows.filter(r => {
    if (status && r.status !== status) return false;
    if (customerId && r.customerId !== customerId) return false;
    return true;
  });

  res.json(
    ListInvoicesResponse.parse({
      data: filtered.map(r => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
        discount: r.discount,
        gstAmount: r.gstAmount,
      })),
      total: filtered.length,
      page,
      limit,
    }),
  );
});

router.get("/invoices/:id", async (req, res): Promise<void> => {
  const params = GetInvoiceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const invoice = await fetchInvoiceWithRelations(params.data.id);
  if (!invoice) {
    res.status(404).json({ error: "Invoice not found" });
    return;
  }

  res.json(GetInvoiceResponse.parse(formatInvoice(invoice)));
});

router.post("/invoices", async (req, res): Promise<void> => {
  const parsed = CreateInvoiceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { customerId, orderId, discount = 0, gstRate = 0, dueDate, notes, items } = parsed.data;

  const subtotal = items.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0);
  const { gstAmount, total } = computeTotals(subtotal, discount, gstRate);

  const invoiceNumber = `INV-${Date.now()}`;

  const [invoice] = await db
    .insert(invoicesTable)
    .values({
      invoiceNumber,
      customerId,
      customerName: `Customer #${customerId}`,
      orderId: orderId ?? null,
      status: "draft",
      subtotal,
      discount,
      gstRate,
      gstAmount,
      total,
      paidAmount: 0,
      dueAmount: total,
      dueDate: dueDate ?? null,
      notes: notes ?? null,
    })
    .returning();

  if (items.length > 0) {
    await db.insert(invoiceLineItemsTable).values(
      items.map(it => ({
        invoiceId: invoice.id,
        description: it.description,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        total: it.quantity * it.unitPrice,
      })),
    );
  }

  const full = await fetchInvoiceWithRelations(invoice.id);
  res.status(201).json(GetInvoiceResponse.parse(formatInvoice(full!)));
});

router.patch("/invoices/:id", async (req, res): Promise<void> => {
  const params = UpdateInvoiceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateInvoiceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const current = await db.query.invoicesTable.findFirst({
    where: eq(invoicesTable.id, params.data.id),
  });

  if (!current) {
    res.status(404).json({ error: "Invoice not found" });
    return;
  }

  if (current.status === "paid") {
    res.status(422).json({ error: "Invoice is fully paid and cannot be edited" });
    return;
  }

  const discount = parsed.data.discount ?? current.discount;
  const gstRate = parsed.data.gstRate ?? current.gstRate;
  const { gstAmount, total } = computeTotals(current.subtotal, discount, gstRate);
  const dueAmount = total - current.paidAmount;

  const [updated] = await db
    .update(invoicesTable)
    .set({
      discount,
      gstRate,
      gstAmount,
      total,
      dueAmount,
      ...(parsed.data.dueDate !== undefined ? { dueDate: parsed.data.dueDate } : {}),
      ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
      ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
    })
    .where(eq(invoicesTable.id, params.data.id))
    .returning();

  const full = await fetchInvoiceWithRelations(updated.id);
  res.json(UpdateInvoiceResponse.parse(formatInvoice(full!)));
});

export default router;
