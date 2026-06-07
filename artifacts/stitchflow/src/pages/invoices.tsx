import { useState } from "react";
import { useListInvoices, useCreateInvoice, useRecordPayment, useListCustomers } from "@workspace/api-client-react";
import type { Invoice } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Plus, FileText, CreditCard, Trash2, Printer, Lock } from "lucide-react";
import { format, parseISO } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { getListInvoicesQueryKey } from "@workspace/api-client-react";
import { generateInvoicePdf } from "@/lib/invoicePdf";

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-gray-100 text-gray-600",
  sent: "bg-blue-100 text-blue-700",
  partial: "bg-amber-100 text-amber-700",
  paid: "bg-green-100 text-green-700",
  overdue: "bg-red-100 text-red-700",
  cancelled: "bg-red-50 text-red-400",
};

function InvoiceDetail({ invoice }: { invoice: Invoice }) {
  const qc = useQueryClient();
  const { mutate: recordPayment, isPending } = useRecordPayment();
  const [showPay, setShowPay] = useState(false);
  const [payment, setPayment] = useState({ amount: "", paymentMode: "cash", reference: "", notes: "" });

  const handlePay = () => {
    recordPayment(
      {
        id: invoice.id,
        data: {
          amount: parseFloat(payment.amount),
          paymentMode: payment.paymentMode,
          reference: payment.reference || undefined,
          notes: payment.notes || undefined,
        },
      },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
          setShowPay(false);
          setPayment({ amount: "", paymentMode: "cash", reference: "", notes: "" });
        },
      }
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-lg font-bold text-foreground">{invoice.invoiceNumber}</h2>
          <p className="text-sm text-muted-foreground">{invoice.customerName}</p>
        </div>
        <Badge className={`text-xs ${STATUS_COLORS[invoice.status] ?? "bg-gray-100"}`}>{invoice.status}</Badge>
      </div>

      {invoice.status === "paid" && (
        <div className="flex items-center gap-2 rounded-lg bg-green-50 border border-green-200 px-3 py-2 text-sm text-green-700">
          <Lock size={14} className="shrink-0" />
          <span>This invoice is fully paid and locked. No further edits can be made.</span>
        </div>
      )}

      <div className="grid grid-cols-3 gap-3">
        <div className="bg-muted rounded-lg p-3 text-center">
          <p className="text-xs text-muted-foreground">Subtotal</p>
          <p className="text-sm font-semibold">₹{invoice.subtotal.toLocaleString()}</p>
        </div>
        <div className="bg-green-50 rounded-lg p-3 text-center">
          <p className="text-xs text-muted-foreground">Paid</p>
          <p className="text-sm font-semibold text-green-700">₹{invoice.paidAmount.toLocaleString()}</p>
        </div>
        <div className={`rounded-lg p-3 text-center ${invoice.dueAmount > 0 ? "bg-amber-50" : "bg-green-50"}`}>
          <p className="text-xs text-muted-foreground">Due</p>
          <p className={`text-sm font-semibold ${invoice.dueAmount > 0 ? "text-amber-700" : "text-green-700"}`}>₹{invoice.dueAmount.toLocaleString()}</p>
        </div>
      </div>

      {invoice.items && invoice.items.length > 0 && (
        <div>
          <p className="text-xs font-medium text-muted-foreground mb-2 uppercase">Line Items</p>
          <div className="space-y-1">
            {invoice.items.map(item => (
              <div key={item.id} className="flex justify-between text-sm py-1 border-b border-border last:border-0">
                <span className="text-foreground">{item.description} <span className="text-muted-foreground">×{item.quantity}</span></span>
                <span className="font-medium">₹{item.total.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {invoice.payments && invoice.payments.length > 0 && (
        <div>
          <p className="text-xs font-medium text-muted-foreground mb-2 uppercase">Payments</p>
          <div className="space-y-1">
            {invoice.payments.map(p => (
              <div key={p.id} className="flex justify-between text-sm py-1 border-b border-border last:border-0">
                <span className="text-muted-foreground capitalize">{p.paymentMode} · {format(parseISO(p.createdAt), "MMM d")}</span>
                <span className="font-medium text-green-700">+₹{p.amount.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          className="flex-1 gap-2"
          onClick={() => generateInvoicePdf(invoice)}
        >
          <Printer size={14} /> Print / Download PDF
        </Button>
        {invoice.dueAmount > 0 && (
          <Button onClick={() => setShowPay(true)} className="flex-1 gap-2" size="sm">
            <CreditCard size={14} /> Record Payment
          </Button>
        )}
      </div>

      <Dialog open={showPay} onOpenChange={setShowPay}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Record Payment</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Amount (₹) *</Label>
              <Input
                type="number"
                placeholder={`Max: ${invoice.dueAmount}`}
                value={payment.amount}
                onChange={e => setPayment(p => ({ ...p, amount: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Payment mode</Label>
              <Select value={payment.paymentMode} onValueChange={v => setPayment(p => ({ ...p, paymentMode: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="upi">UPI</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                  <SelectItem value="cheque">Cheque</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Reference / UTR</Label>
              <Input placeholder="Transaction reference" value={payment.reference} onChange={e => setPayment(p => ({ ...p, reference: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Textarea rows={2} value={payment.notes} onChange={e => setPayment(p => ({ ...p, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPay(false)}>Cancel</Button>
            <Button onClick={handlePay} disabled={isPending || !payment.amount}>
              {isPending ? "Saving…" : "Record"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function InvoicesPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selected, setSelected] = useState<Invoice | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [page, setPage] = useState(1);

  const { data, isLoading } = useListInvoices({ status: statusFilter !== "all" ? statusFilter : undefined, page, limit: 20 });
  const { data: customers } = useListCustomers({ limit: 200 });
  const { mutate: createInvoice, isPending: creating } = useCreateInvoice();

  const [newInv, setNewInv] = useState({
    customerId: "",
    dueDate: "",
    notes: "",
    discount: "",
    gstRate: "",
    items: [{ description: "", quantity: "1", unitPrice: "" }],
  });

  const addItem = () => setNewInv(p => ({ ...p, items: [...p.items, { description: "", quantity: "1", unitPrice: "" }] }));
  const removeItem = (i: number) => setNewInv(p => ({ ...p, items: p.items.filter((_, idx) => idx !== i) }));
  const setItem = (i: number, f: string, v: string) => setNewInv(p => ({
    ...p,
    items: p.items.map((item, idx) => idx === i ? { ...item, [f]: v } : item),
  }));

  const subtotal = newInv.items.reduce((s, it) => s + (parseFloat(it.quantity) || 0) * (parseFloat(it.unitPrice) || 0), 0);

  const handleCreate = () => {
    if (!newInv.customerId) return;
    createInvoice(
      {
        data: {
          customerId: parseInt(newInv.customerId),
          dueDate: newInv.dueDate || undefined,
          notes: newInv.notes || undefined,
          discount: newInv.discount ? parseFloat(newInv.discount) : undefined,
          gstRate: newInv.gstRate ? parseFloat(newInv.gstRate) : undefined,
          items: newInv.items
            .filter(it => it.description && it.unitPrice)
            .map(it => ({
              description: it.description,
              quantity: parseInt(it.quantity) || 1,
              unitPrice: parseFloat(it.unitPrice),
            })),
        },
      },
      {
        onSuccess: (inv) => {
          qc.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
          setShowNew(false);
          setSelected(inv);
          setNewInv({ customerId: "", dueDate: "", notes: "", discount: "", gstRate: "", items: [{ description: "", quantity: "1", unitPrice: "" }] });
        },
      }
    );
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Invoices</h1>
          <p className="text-muted-foreground text-sm mt-0.5">{data?.total ?? 0} total invoices</p>
        </div>
        <Button onClick={() => setShowNew(true)} className="gap-2">
          <Plus size={16} /> New Invoice
        </Button>
      </div>

      <div className="flex gap-2 mb-4 flex-wrap">
        {["all", "draft", "sent", "partial", "paid", "overdue"].map(s => (
          <button
            key={s}
            onClick={() => { setStatusFilter(s); setPage(1); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors capitalize ${statusFilter === s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 space-y-2">
          {isLoading ? <p className="text-sm text-muted-foreground py-4">Loading…</p> :
            (data?.data ?? []).length === 0 ? <p className="text-sm text-muted-foreground py-4">No invoices</p> :
              (data?.data ?? []).map((inv: Invoice) => (
                <button
                  key={inv.id}
                  onClick={() => setSelected(inv)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors ${selected?.id === inv.id ? "border-primary bg-primary/5" : "border-card-border bg-card hover:border-muted-foreground/30"}`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium font-mono">{inv.invoiceNumber}</span>
                    <Badge className={`text-xs ${STATUS_COLORS[inv.status] ?? "bg-gray-100"}`}>{inv.status}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{inv.customerName}</p>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-sm font-semibold">₹{inv.total.toLocaleString()}</span>
                    {inv.dueAmount > 0 && (
                      <span className="text-xs text-amber-600">Due: ₹{inv.dueAmount.toLocaleString()}</span>
                    )}
                  </div>
                  {inv.dueDate && (
                    <p className="text-xs text-muted-foreground mt-1">{format(parseISO(inv.dueDate), "MMM d, yyyy")}</p>
                  )}
                </button>
              ))
          }

          {data && data.total > 20 && (
            <div className="flex gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Previous</Button>
              <Button variant="outline" size="sm" onClick={() => setPage(p => p + 1)} disabled={page * 20 >= data.total}>Next</Button>
            </div>
          )}
        </div>

        <div className="lg:col-span-3">
          {selected ? (
            <Card>
              <CardContent className="p-5">
                <InvoiceDetail invoice={selected} />
              </CardContent>
            </Card>
          ) : (
            <div className="flex flex-col items-center justify-center h-64 rounded-xl border-2 border-dashed border-border text-muted-foreground gap-2">
              <FileText size={24} className="opacity-40" />
              <p className="text-sm">Select an invoice to view details</p>
            </div>
          )}
        </div>
      </div>

      <Dialog open={showNew} onOpenChange={setShowNew}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New Invoice</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Customer *</Label>
              <Select value={newInv.customerId} onValueChange={v => setNewInv(p => ({ ...p, customerId: v }))}>
                <SelectTrigger><SelectValue placeholder="Select customer" /></SelectTrigger>
                <SelectContent>
                  {(customers?.data ?? []).map(c => (
                    <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Line Items</Label>
                <Button variant="ghost" size="sm" onClick={addItem} className="h-7 gap-1 text-xs">
                  <Plus size={12} /> Add
                </Button>
              </div>
              {newInv.items.map((item, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-center">
                  <Input className="col-span-5" placeholder="Description" value={item.description} onChange={e => setItem(i, "description", e.target.value)} />
                  <Input className="col-span-2" type="number" placeholder="Qty" value={item.quantity} onChange={e => setItem(i, "quantity", e.target.value)} />
                  <Input className="col-span-3" type="number" placeholder="Price" value={item.unitPrice} onChange={e => setItem(i, "unitPrice", e.target.value)} />
                  <span className="col-span-1 text-xs text-muted-foreground text-right">
                    {((parseFloat(item.quantity) || 0) * (parseFloat(item.unitPrice) || 0)).toLocaleString()}
                  </span>
                  <Button variant="ghost" size="icon" className="col-span-1 h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => removeItem(i)}>
                    <Trash2 size={12} />
                  </Button>
                </div>
              ))}
              <div className="text-right text-sm font-medium">Subtotal: ₹{subtotal.toLocaleString()}</div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Discount (₹)</Label>
                <Input type="number" placeholder="0" value={newInv.discount} onChange={e => setNewInv(p => ({ ...p, discount: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>GST Rate (%)</Label>
                <Input type="number" placeholder="0" value={newInv.gstRate} onChange={e => setNewInv(p => ({ ...p, gstRate: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Due date</Label>
                <Input type="date" value={newInv.dueDate} onChange={e => setNewInv(p => ({ ...p, dueDate: e.target.value }))} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Textarea rows={2} value={newInv.notes} onChange={e => setNewInv(p => ({ ...p, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNew(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={creating || !newInv.customerId}>
              {creating ? "Creating…" : "Create Invoice"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
