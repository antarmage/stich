import React, { useState, useMemo } from "react";
import { format, isToday, parseISO } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import {
  UserPlus, ClipboardList, Search, Phone, Mail, MapPin,
  ChevronDown, ChevronRight, X, CheckCircle2, Clock,
  AlertCircle, CalendarDays, Users, Package, IndianRupee,
  Plus, Loader2, MessageSquare, CreditCard, FileText,
} from "lucide-react";
import {
  useListCustomers,
  useCreateCustomer,
  useGetOrdersKanban,
  useListOrders,
  useListInvoices,
  useRecordPayment,
  getListCustomersQueryKey,
  getListInvoicesQueryKey,
} from "@workspace/api-client-react";
import { Customer, Order, Invoice } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

// ── Helpers ─────────────────────────────────────────────────────────────────
function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials = name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
  const colors = ["#1C2B4A", "#C8963E", "#6366F1", "#10B981", "#F59E0B", "#EF4444"];
  const bg = colors[name.charCodeAt(0) % colors.length];
  return (
    <div style={{ width: size, height: size, background: bg, borderRadius: 10 }}
      className="flex items-center justify-center shrink-0">
      <span className="text-white font-bold" style={{ fontSize: size * 0.35 }}>{initials}</span>
    </div>
  );
}

const STATUS_LABEL: Record<string, string> = {
  pending: "Pending", in_progress: "In Progress", cutting: "Cutting",
  stitching: "Stitching", finishing: "Finishing", delivered: "Delivered",
};
const STATUS_COLOR: Record<string, string> = {
  pending: "bg-gray-100 text-gray-600",
  in_progress: "bg-blue-100 text-blue-700",
  cutting: "bg-amber-100 text-amber-700",
  stitching: "bg-purple-100 text-purple-700",
  finishing: "bg-[#C8963E]/15 text-[#C8963E]",
  delivered: "bg-green-100 text-green-700",
};

// ── New Customer Form ────────────────────────────────────────────────────────
function NewCustomerPanel({ onClose, onCreated }: {
  onClose: () => void;
  onCreated: (c: Customer) => void;
}) {
  const qc = useQueryClient();
  const { mutate: createCustomer, isPending } = useCreateCustomer();
  const [form, setForm] = useState({
    name: "", phone: "", whatsapp: "", email: "", address: "", notes: "",
  });
  const [error, setError] = useState("");
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(p => ({ ...p, [k]: e.target.value }));

  const handleSubmit = () => {
    if (!form.name.trim()) { setError("Name is required"); return; }
    if (!form.phone.trim()) { setError("Phone is required"); return; }
    setError("");
    createCustomer(
      {
        data: {
          name: form.name.trim(),
          phone: form.phone.trim(),
          whatsapp: form.whatsapp.trim() || undefined,
          email: form.email.trim() || undefined,
          address: form.address.trim() || undefined,
          notes: form.notes.trim() || undefined,
        },
      } as Parameters<typeof createCustomer>[0],
      {
        onSuccess: (customer) => {
          qc.invalidateQueries({ queryKey: getListCustomersQueryKey() });
          onCreated(customer as Customer);
        },
        onError: () => setError("Failed to create customer. Please try again."),
      }
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[480px] overflow-hidden">
        {/* Header */}
        <div className="bg-[#1C2B4A] px-6 py-4 flex items-center justify-between">
          <div>
            <p className="text-[17px] font-bold text-white">New Customer</p>
            <p className="text-[11px] text-white/50 mt-0.5">Add a walk-in or new client</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors">
            <X size={15} className="text-white" />
          </button>
        </div>

        {/* Form */}
        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 space-y-1.5">
              <Label className="text-[12px]">Full Name <span className="text-red-400">*</span></Label>
              <Input placeholder="e.g. Priya Sharma" value={form.name} onChange={set("name")} autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[12px]">Phone <span className="text-red-400">*</span></Label>
              <Input placeholder="+91 98765 43210" value={form.phone} onChange={set("phone")} type="tel" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[12px]">WhatsApp</Label>
              <Input placeholder="Same as phone?" value={form.whatsapp} onChange={set("whatsapp")} type="tel" />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label className="text-[12px]">Email</Label>
              <Input placeholder="priya@example.com" value={form.email} onChange={set("email")} type="email" />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label className="text-[12px]">Address</Label>
              <Input placeholder="Street, area…" value={form.address} onChange={set("address")} />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label className="text-[12px]">Notes</Label>
              <Textarea placeholder="Fitting preferences, how they found us…" value={form.notes} onChange={set("notes")} rows={2} />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 text-red-600 bg-red-50 rounded-lg px-3 py-2 text-[12px]">
              <AlertCircle size={13} /> {error}
            </div>
          )}
        </div>

        <div className="px-6 pb-6 flex gap-3">
          <Button variant="outline" className="flex-1" onClick={onClose}>Cancel</Button>
          <Button
            className="flex-1 bg-[#C8963E] hover:bg-[#b3832e] text-white"
            onClick={handleSubmit}
            disabled={isPending}
          >
            {isPending ? <><Loader2 size={14} className="animate-spin mr-1.5" />Saving…</> : "Add Customer"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Customer Search Card ────────────────────────────────────────────────────
function CustomerRow({ customer, orders, onNewOrder }: {
  customer: Customer;
  orders: Order[];
  onNewOrder: (c: Customer) => void;
}) {
  const [open, setOpen] = useState(false);
  const activeOrders = orders.filter(o => o.customerId === customer.id && o.status !== "delivered" && o.status !== "cancelled");

  return (
    <div className="bg-white border border-gray-100 rounded-xl overflow-hidden shadow-sm">
      <div
        className="flex items-center gap-3 p-4 hover:bg-gray-50/50 transition-colors cursor-pointer"
        onClick={() => setOpen(p => !p)}
        role="button"
        tabIndex={0}
        onKeyDown={e => e.key === "Enter" && setOpen(p => !p)}
      >
        <Avatar name={customer.name} size={40} />
        <div className="flex-1 min-w-0">
          <p className="text-[14px] font-bold text-[#1C2B4A] truncate">{customer.name}</p>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-[11px] text-gray-400">{customer.phone}</span>
            {activeOrders.length > 0 && (
              <span className="text-[10px] font-semibold bg-[#1C2B4A]/8 text-[#1C2B4A] px-1.5 py-0.5 rounded-full">
                {activeOrders.length} active
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={e => { e.stopPropagation(); onNewOrder(customer); }}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-[#C8963E]/10 text-[#C8963E] rounded-lg text-[11px] font-semibold hover:bg-[#C8963E]/20 transition-colors"
          >
            <Plus size={11} /> Order
          </button>
          {open ? <ChevronDown size={15} className="text-gray-400" /> : <ChevronRight size={15} className="text-gray-400" />}
        </div>
      </div>

      {open && (
        <div className="border-t border-gray-100 bg-[#F8F6F3]/50">
          {/* Contact details */}
          <div className="px-4 py-3 flex flex-wrap gap-x-6 gap-y-1">
            {customer.phone && (
              <a href={`tel:${customer.phone}`} className="flex items-center gap-1.5 text-[11px] text-gray-500 hover:text-[#1C2B4A]">
                <Phone size={11} className="text-gray-400" /> {customer.phone}
              </a>
            )}
            {customer.whatsapp && (
              <a href={`https://wa.me/${customer.whatsapp.replace(/\D/g,"")}`} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-1.5 text-[11px] text-green-600 hover:text-green-700">
                <MessageSquare size={11} /> WhatsApp
              </a>
            )}
            {customer.email && (
              <a href={`mailto:${customer.email}`} className="flex items-center gap-1.5 text-[11px] text-gray-500 hover:text-[#1C2B4A]">
                <Mail size={11} className="text-gray-400" /> {customer.email}
              </a>
            )}
            {customer.address && (
              <span className="flex items-center gap-1.5 text-[11px] text-gray-400">
                <MapPin size={11} /> {customer.address}
              </span>
            )}
          </div>

          {/* Active orders */}
          {activeOrders.length === 0 ? (
            <div className="px-4 pb-3 text-[11px] text-gray-400 italic">No active orders</div>
          ) : (
            <div className="divide-y divide-gray-100">
              {activeOrders.map(o => (
                <div key={o.id} className="px-4 py-2.5 flex items-center justify-between">
                  <div>
                    <p className="text-[12px] font-semibold text-[#1C2B4A]">{o.garmentType}</p>
                    <p className="text-[10px] text-gray-400 mt-0.5 font-mono">{o.orderNumber}
                      {o.promisedDeliveryDate && <> · Due {format(parseISO(o.promisedDeliveryDate), "d MMM")}</>}
                    </p>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${STATUS_COLOR[o.status] ?? "bg-gray-100 text-gray-600"}`}>
                    {STATUS_LABEL[o.status] ?? o.status}
                  </span>
                </div>
              ))}
            </div>
          )}
          {customer.notes && (
            <p className="px-4 pb-3 text-[11px] text-gray-400 italic">"{customer.notes}"</p>
          )}
        </div>
      )}
    </div>
  );
}

// ── Stat card ────────────────────────────────────────────────────────────────
function StatCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string | number; color: string }) {
  return (
    <div className={`flex items-center gap-3 bg-white rounded-xl border p-4 ${color}`}>
      <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: "currentColor", opacity: 1 }}>
        <div className="opacity-100">{icon}</div>
      </div>
      <div>
        <p className="text-[20px] font-black leading-none">{value}</p>
        <p className="text-[11px] font-medium opacity-60 mt-0.5">{label}</p>
      </div>
    </div>
  );
}

// ── Payment Row ──────────────────────────────────────────────────────────────
const PAYMENT_MODES = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
  { value: "bank_transfer", label: "Bank Transfer" },
];

function PaymentRow({ invoice }: { invoice: Invoice }) {
  const qc = useQueryClient();
  const { mutate: recordPayment, isPending } = useRecordPayment();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ amount: String(invoice.dueAmount), mode: "cash", ref: "" });
  const [err, setErr] = useState("");

  const handlePay = () => {
    const amt = parseFloat(form.amount);
    if (!amt || amt <= 0) { setErr("Enter a valid amount"); return; }
    if (amt > invoice.dueAmount) { setErr(`Max due is ₹${invoice.dueAmount.toLocaleString("en-IN")}`); return; }
    setErr("");
    recordPayment(
      { id: invoice.id, data: { amount: amt, paymentMode: form.mode, reference: form.ref || undefined } },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
          setOpen(false);
          setForm({ amount: String(invoice.dueAmount), mode: "cash", ref: "" });
        },
        onError: () => setErr("Payment failed. Try again."),
      }
    );
  };

  return (
    <div className="border-b border-gray-50 last:border-0">
      <div className="flex items-center justify-between py-2.5 gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar name={invoice.customerName} size={28} />
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-[#1C2B4A] truncate">{invoice.customerName}</p>
            <p className="text-[10px] text-gray-400 font-mono">{invoice.invoiceNumber}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="text-right">
            <p className="text-[12px] font-black text-red-500">₹{invoice.dueAmount.toLocaleString("en-IN")}</p>
            <p className="text-[9px] text-gray-400">{invoice.status}</p>
          </div>
          <button
            onClick={() => { setOpen(p => !p); setErr(""); }}
            className="px-2.5 py-1 bg-green-50 text-green-700 rounded-lg text-[11px] font-semibold hover:bg-green-100 transition-colors"
          >
            Collect
          </button>
        </div>
      </div>

      {open && (
        <div className="bg-[#F8F6F3] rounded-xl p-3 mb-2.5 space-y-2">
          <div className="flex gap-2">
            <div className="flex-1 space-y-1">
              <p className="text-[10px] font-semibold text-gray-500 uppercase">Amount (₹)</p>
              <input
                type="number"
                value={form.amount}
                onChange={e => setForm(p => ({ ...p, amount: e.target.value }))}
                className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-[12px] font-bold text-[#1C2B4A] focus:outline-none focus:border-[#C8963E]"
              />
            </div>
            <div className="flex-1 space-y-1">
              <p className="text-[10px] font-semibold text-gray-500 uppercase">Mode</p>
              <select
                value={form.mode}
                onChange={e => setForm(p => ({ ...p, mode: e.target.value }))}
                className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-[12px] text-[#1C2B4A] focus:outline-none focus:border-[#C8963E]"
              >
                {PAYMENT_MODES.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </div>
          </div>
          {(form.mode === "upi" || form.mode === "card" || form.mode === "bank_transfer") && (
            <input
              type="text"
              placeholder={form.mode === "upi" ? "UPI ref / TxID" : form.mode === "card" ? "Last 4 digits" : "Transfer ref"}
              value={form.ref}
              onChange={e => setForm(p => ({ ...p, ref: e.target.value }))}
              className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-[12px] text-[#1C2B4A] focus:outline-none focus:border-[#C8963E]"
            />
          )}
          {err && <p className="text-[10px] text-red-500">{err}</p>}
          <div className="flex gap-2 pt-0.5">
            <button onClick={() => setOpen(false)} className="flex-1 py-1.5 text-[11px] font-semibold text-gray-500 hover:text-gray-700">Cancel</button>
            <button
              onClick={handlePay}
              disabled={isPending}
              className="flex-1 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-[11px] font-bold transition-colors disabled:opacity-60"
            >
              {isPending ? "Saving…" : "Confirm"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────
export default function ReceptionistPage() {
  const [, navigate] = useLocation();
  const qc = useQueryClient();

  const [search, setSearch] = useState("");
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [expandedNew, setExpandedNew] = useState<Customer | null>(null);

  const { data: customers } = useListCustomers({ limit: 500 } as Parameters<typeof useListCustomers>[0]);
  const { data: kanban } = useGetOrdersKanban();
  const { data: invoicesData } = useListInvoices({ limit: 200 } as Parameters<typeof useListInvoices>[0]);

  const allOrders = useMemo(() => (kanban?.columns ?? []).flatMap(c => c.orders), [kanban]);

  // Today's orders (created today)
  const ordersToday = allOrders.filter(o => isToday(parseISO(o.createdAt)));

  // Today's schedule (delivery/trial due today)
  const scheduleToday = allOrders
    .filter(o => o.promisedDeliveryDate && isToday(parseISO(o.promisedDeliveryDate)) && o.status !== "delivered" && o.status !== "cancelled")
    .sort((a, b) => (a.promisedDeliveryDate ?? "").localeCompare(b.promisedDeliveryDate ?? ""));

  // Pending advance collection (has total but no advance taken)
  const pendingAdvance = allOrders.filter(o =>
    o.status !== "delivered" && o.status !== "cancelled" &&
    (o.totalAmount ?? 0) > 0 && (o.advanceAmount ?? 0) === 0
  );

  // Outstanding invoices (partial or overdue, due amount > 0)
  const outstandingInvoices = useMemo(() => {
    const list = invoicesData?.data ?? [];
    return list
      .filter((inv: Invoice) => inv.dueAmount > 0 && (inv.status === "partial" || inv.status === "overdue" || inv.status === "sent"))
      .sort((a: Invoice, b: Invoice) => b.dueAmount - a.dueAmount);
  }, [invoicesData]);

  // Customer search
  const filteredCustomers = useMemo(() => {
    const list = customers?.data ?? [];
    const q = search.toLowerCase().trim();
    if (!q) return list.slice(0, 8);
    return list.filter((c: Customer) =>
      c.name.toLowerCase().includes(q) || c.phone.includes(q) || (c.email ?? "").toLowerCase().includes(q)
    ).slice(0, 12);
  }, [customers, search]);

  const handleNewCustomerCreated = (c: Customer) => {
    setShowNewCustomer(false);
    setSearch(c.name);
    setExpandedNew(c);
  };

  const handleNewOrder = (c: Customer) => {
    navigate(`/orders?customerId=${c.id}`);
  };

  return (
    <>
      <div className="flex flex-col gap-6 p-6 max-w-[1300px] mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[22px] font-black text-[#1C2B4A]">Front Desk</h1>
            <p className="text-[13px] text-gray-400 mt-0.5">{format(new Date(), "EEEE, d MMMM yyyy")}</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowNewCustomer(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-white border-2 border-[#1C2B4A] text-[#1C2B4A] rounded-xl text-[13px] font-bold hover:bg-[#1C2B4A]/5 transition-colors"
            >
              <UserPlus size={15} /> New Customer
            </button>
            <button
              onClick={() => navigate("/orders")}
              className="flex items-center gap-2 px-4 py-2.5 bg-[#C8963E] text-white rounded-xl text-[13px] font-bold hover:bg-[#b3832e] transition-colors shadow-sm"
            >
              <ClipboardList size={15} /> New Order
            </button>
          </div>
        </div>

        {/* Stat strip */}
        <div className="grid grid-cols-4 gap-4">
          <div className="flex items-center gap-3 bg-white rounded-xl border border-gray-100 p-4">
            <div className="w-9 h-9 rounded-xl bg-[#1C2B4A]/8 flex items-center justify-center shrink-0">
              <Package size={17} className="text-[#1C2B4A]" />
            </div>
            <div>
              <p className="text-[20px] font-black text-[#1C2B4A] leading-none">{ordersToday.length}</p>
              <p className="text-[11px] text-gray-400 mt-0.5">Orders today</p>
            </div>
          </div>
          <div className="flex items-center gap-3 bg-white rounded-xl border border-gray-100 p-4">
            <div className="w-9 h-9 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
              <CalendarDays size={17} className="text-amber-500" />
            </div>
            <div>
              <p className="text-[20px] font-black text-amber-500 leading-none">{scheduleToday.length}</p>
              <p className="text-[11px] text-gray-400 mt-0.5">Due today</p>
            </div>
          </div>
          <div className="flex items-center gap-3 bg-white rounded-xl border border-[#C8963E]/20 p-4">
            <div className="w-9 h-9 rounded-xl bg-[#C8963E]/10 flex items-center justify-center shrink-0">
              <IndianRupee size={17} className="text-[#C8963E]" />
            </div>
            <div>
              <p className="text-[20px] font-black text-[#C8963E] leading-none">{pendingAdvance.length}</p>
              <p className="text-[11px] text-gray-400 mt-0.5">Advance pending</p>
            </div>
          </div>
          <div className="flex items-center gap-3 bg-white rounded-xl border border-red-100 p-4">
            <div className="w-9 h-9 rounded-xl bg-red-50 flex items-center justify-center shrink-0">
              <CreditCard size={17} className="text-red-500" />
            </div>
            <div>
              <p className="text-[20px] font-black text-red-500 leading-none">{outstandingInvoices.length}</p>
              <p className="text-[11px] text-gray-400 mt-0.5">Bills outstanding</p>
            </div>
          </div>
        </div>

        {/* Two-column layout */}
        <div className="grid grid-cols-[1fr_300px] gap-6">

          {/* ── LEFT: Customer Lookup ── */}
          <div className="flex flex-col gap-4">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Search size={14} className="text-[#1C2B4A]" />
                <h2 className="text-[13px] font-black text-[#1C2B4A] uppercase tracking-wider">Customer Lookup</h2>
              </div>

              {/* Search */}
              <div className="relative mb-4">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search by name, phone, or email…"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-[13px] text-[#1C2B4A] placeholder-gray-400 focus:outline-none focus:border-[#C8963E] focus:ring-1 focus:ring-[#C8963E] shadow-sm"
                />
                {search && (
                  <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-500">
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Results */}
              {!search && filteredCustomers.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 p-8 text-center">
                  <Search size={24} className="text-gray-200 mx-auto mb-2" />
                  <p className="text-[13px] font-semibold text-gray-400">Type a name or phone to look up a customer</p>
                </div>
              ) : filteredCustomers.length === 0 ? (
                <div className="bg-white rounded-xl border border-dashed border-gray-200 p-8 text-center">
                  <p className="text-[13px] font-semibold text-gray-400 mb-3">No customer found for "{search}"</p>
                  <button
                    onClick={() => setShowNewCustomer(true)}
                    className="flex items-center gap-1.5 mx-auto px-4 py-2 bg-[#1C2B4A] text-white rounded-lg text-[12px] font-semibold hover:bg-[#243659] transition-colors"
                  >
                    <UserPlus size={13} /> Add as new customer
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {!search && (
                    <p className="text-[11px] text-gray-400 mb-2">Showing recent customers · Type to search all {customers?.total ?? 0}</p>
                  )}
                  {filteredCustomers.map(c => (
                    <CustomerRow
                      key={c.id}
                      customer={c}
                      orders={allOrders}
                      onNewOrder={handleNewOrder}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Orders created today */}
            {ordersToday.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <CheckCircle2 size={14} className="text-green-500" />
                  <h2 className="text-[13px] font-black text-[#1C2B4A] uppercase tracking-wider">Orders Created Today</h2>
                  <span className="ml-auto text-[11px] text-gray-400">{ordersToday.length} order{ordersToday.length > 1 ? "s" : ""}</span>
                </div>
                <div className="space-y-2">
                  {ordersToday.map(o => (
                    <div key={o.id} className="bg-white rounded-xl border border-green-100 px-4 py-3 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Avatar name={o.customerName} size={34} />
                        <div>
                          <p className="text-[13px] font-bold text-[#1C2B4A]">{o.customerName}</p>
                          <p className="text-[11px] text-gray-400">{o.garmentType} · <span className="font-mono">{o.orderNumber}</span></p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {(o.totalAmount ?? 0) > 0 && (
                          <span className="text-[12px] font-bold text-[#1C2B4A]">₹{o.totalAmount!.toLocaleString("en-IN")}</span>
                        )}
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${STATUS_COLOR[o.status] ?? "bg-gray-100 text-gray-600"}`}>
                          {STATUS_LABEL[o.status] ?? o.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ── RIGHT: Schedule + Advance ── */}
          <div className="flex flex-col gap-4">

            {/* Today's schedule */}
            <div className="bg-white rounded-xl border border-gray-100 p-4">
              <div className="flex items-center gap-2 mb-3">
                <CalendarDays size={14} className="text-[#1C2B4A]" />
                <h3 className="text-[12px] font-black text-[#1C2B4A] uppercase tracking-wider">Today's Schedule</h3>
                {scheduleToday.length > 0 && (
                  <span className="ml-auto bg-amber-100 text-amber-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                    {scheduleToday.length}
                  </span>
                )}
              </div>
              {scheduleToday.length === 0 ? (
                <p className="text-[11px] text-gray-400 text-center py-4">No deliveries or trials today</p>
              ) : (
                <div className="space-y-2">
                  {scheduleToday.map(o => (
                    <div key={o.id} className="flex items-start gap-3 py-2.5 border-b border-gray-50 last:border-0">
                      <Avatar name={o.customerName} size={30} />
                      <div className="flex-1 min-w-0">
                        <p className="text-[12px] font-bold text-[#1C2B4A] truncate">{o.customerName}</p>
                        <p className="text-[10px] text-gray-400 truncate">{o.garmentType}</p>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${STATUS_COLOR[o.status] ?? "bg-gray-100 text-gray-600"}`}>
                        {STATUS_LABEL[o.status] ?? o.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Pending advance collection */}
            <div className="bg-white rounded-xl border border-[#C8963E]/20 p-4">
              <div className="flex items-center gap-2 mb-3">
                <IndianRupee size={14} className="text-[#C8963E]" />
                <h3 className="text-[12px] font-black text-[#1C2B4A] uppercase tracking-wider">Advance Pending</h3>
                {pendingAdvance.length > 0 && (
                  <span className="ml-auto bg-[#C8963E]/10 text-[#C8963E] text-[10px] font-bold px-2 py-0.5 rounded-full">
                    {pendingAdvance.length}
                  </span>
                )}
              </div>
              {pendingAdvance.length === 0 ? (
                <div className="text-center py-4">
                  <CheckCircle2 size={22} className="text-green-400 mx-auto mb-1.5" />
                  <p className="text-[11px] text-gray-400">All advances collected</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {pendingAdvance.slice(0, 8).map(o => (
                    <div key={o.id} className="flex items-center justify-between py-2.5 border-b border-gray-50 last:border-0 gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar name={o.customerName} size={28} />
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-[#1C2B4A] truncate">{o.customerName}</p>
                          <p className="text-[10px] text-gray-400 truncate">{o.garmentType}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[12px] font-black text-[#C8963E]">₹{(o.totalAmount ?? 0).toLocaleString("en-IN")}</p>
                        <p className="text-[9px] text-gray-400">due</p>
                      </div>
                    </div>
                  ))}
                  {pendingAdvance.length > 8 && (
                    <p className="text-[11px] text-gray-400 text-center pt-1">+{pendingAdvance.length - 8} more</p>
                  )}
                </div>
              )}
            </div>

            {/* Payments Due */}
            <div className="bg-white rounded-xl border border-red-100 p-4">
              <div className="flex items-center gap-2 mb-3">
                <CreditCard size={14} className="text-red-500" />
                <h3 className="text-[12px] font-black text-[#1C2B4A] uppercase tracking-wider">Payments Due</h3>
                {outstandingInvoices.length > 0 && (
                  <span className="ml-auto bg-red-50 text-red-500 text-[10px] font-bold px-2 py-0.5 rounded-full">
                    {outstandingInvoices.length}
                  </span>
                )}
              </div>
              {outstandingInvoices.length === 0 ? (
                <div className="text-center py-4">
                  <CheckCircle2 size={22} className="text-green-400 mx-auto mb-1.5" />
                  <p className="text-[11px] text-gray-400">All invoices settled</p>
                </div>
              ) : (
                <div>
                  {outstandingInvoices.slice(0, 6).map((inv: Invoice) => (
                    <PaymentRow key={inv.id} invoice={inv} />
                  ))}
                  {outstandingInvoices.length > 6 && (
                    <button
                      onClick={() => navigate("/invoices")}
                      className="w-full text-center text-[11px] text-gray-400 hover:text-[#1C2B4A] pt-2 transition-colors"
                    >
                      +{outstandingInvoices.length - 6} more · View all
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Quick actions */}
            <div className="bg-white rounded-xl border border-gray-100 p-4">
              <h3 className="text-[12px] font-black text-[#1C2B4A] uppercase tracking-wider mb-3">Quick Actions</h3>
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => setShowNewCustomer(true)}
                  className="flex items-center gap-2.5 px-3 py-2.5 bg-[#1C2B4A]/5 text-[#1C2B4A] rounded-xl text-[12px] font-semibold hover:bg-[#1C2B4A]/10 transition-colors text-left"
                >
                  <UserPlus size={14} /> Add New Customer
                </button>
                <button
                  onClick={() => navigate("/orders")}
                  className="flex items-center gap-2.5 px-3 py-2.5 bg-[#C8963E]/10 text-[#C8963E] rounded-xl text-[12px] font-semibold hover:bg-[#C8963E]/20 transition-colors text-left"
                >
                  <ClipboardList size={14} /> Create New Order
                </button>
                <button
                  onClick={() => navigate("/invoices")}
                  className="flex items-center gap-2.5 px-3 py-2.5 bg-red-50 text-red-600 rounded-xl text-[12px] font-semibold hover:bg-red-100 transition-colors text-left"
                >
                  <FileText size={14} /> Billing &amp; Invoices
                </button>
                <button
                  onClick={() => navigate("/measurements")}
                  className="flex items-center gap-2.5 px-3 py-2.5 bg-gray-50 text-gray-600 rounded-xl text-[12px] font-semibold hover:bg-gray-100 transition-colors text-left"
                >
                  <Clock size={14} /> Measurements Register
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* New Customer Modal */}
      {showNewCustomer && (
        <NewCustomerPanel
          onClose={() => setShowNewCustomer(false)}
          onCreated={handleNewCustomerCreated}
        />
      )}
    </>
  );
}
