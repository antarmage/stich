import { useState } from "react";
import { useLocation } from "wouter";
import { useListCustomers, useListOrders } from "@workspace/api-client-react";
import { format } from "date-fns";
import { Search, Ruler, Plus, ChevronRight, AlertTriangle, CheckCircle, Clock } from "lucide-react";

// ─── Avatar ───────────────────────────────────────────────────────────────────

function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const colors = ["#6366F1","#8B5CF6","#EC4899","#F59E0B","#10B981","#3B82F6","#EF4444","#14B8A6"];
  const color  = colors[(name.charCodeAt(0) || 0) % colors.length];
  const initials = name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
  return (
    <div className="rounded-full flex items-center justify-center text-white font-bold shrink-0"
      style={{ width: size, height: size, background: color, fontSize: size * 0.35 }}>
      {initials}
    </div>
  );
}

// ─── Status badge ─────────────────────────────────────────────────────────────

const STATUS_STYLE: Record<string, string> = {
  pending:    "bg-yellow-50 text-yellow-700 border-yellow-200",
  in_progress:"bg-blue-50  text-blue-700  border-blue-200",
  cutting:    "bg-orange-50 text-orange-700 border-orange-200",
  completed:  "bg-green-50 text-green-700 border-green-200",
  delivered:  "bg-gray-50  text-gray-600  border-gray-200",
};

function StatusBadge({ status }: { status: string }) {
  const label = status.replace(/_/g, " ");
  const cls   = STATUS_STYLE[status] ?? "bg-gray-50 text-gray-500 border-gray-200";
  return (
    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border capitalize ${cls}`}>
      {label}
    </span>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

const ACTIVE_STATUSES = new Set(["pending", "in_progress", "cutting", "stitching", "finishing"]);

export default function MeasurementsPage() {
  const [, navigate] = useLocation();
  const [tab, setTab] = useState<"register" | "pending">("register");
  const [search, setSearch] = useState("");

  const { data: customersData } = useListCustomers({ limit: 200 } as Parameters<typeof useListCustomers>[0]);
  const { data: ordersData }    = useListOrders({ limit: 200 } as Parameters<typeof useListOrders>[0]);

  const customers = customersData?.data ?? [];
  const orders    = ordersData?.data    ?? [];

  // ── Register tab: searchable customer list ────────────────────────────────

  const filtered = search.trim()
    ? customers.filter(c =>
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.phone.includes(search)
      )
    : customers;

  // ── Pending tab: active orders grouped by customer ────────────────────────

  // Deduplicate by customerId, keep only active-status orders
  const activeOrders = orders.filter(o => ACTIVE_STATUSES.has(o.status));

  // Group orders by customerId
  const byCustomer = activeOrders.reduce<Record<number, typeof activeOrders>>((acc, o) => {
    if (!acc[o.customerId]) acc[o.customerId] = [];
    acc[o.customerId].push(o);
    return acc;
  }, {});

  const pendingGroups = Object.values(byCustomer);

  // ── Counts for tab badges ─────────────────────────────────────────────────

  const pendingCount = pendingGroups.length;

  return (
    <div className="min-h-full bg-[#F8F6F3] flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-[18px] font-bold text-[#1C2B4A]">Measurements</h1>
          <p className="text-[12px] text-gray-400 mt-0.5">Customer measurement register & pending recordings</p>
        </div>
        <button
          onClick={() => navigate("/customers")}
          className="flex items-center gap-1.5 px-4 py-2 bg-[#1C2B4A] text-white rounded-lg text-[12px] font-semibold hover:bg-[#243659] transition-colors"
        >
          <Plus size={13} /> New Measurement
        </button>
      </header>

      {/* Tabs */}
      <div className="bg-white border-b border-gray-200 px-6 flex items-center gap-0 shrink-0">
        {[
          { id: "register" as const, label: "Measurement Register", count: customers.length },
          { id: "pending"  as const, label: "Needs Measurements",   count: pendingCount, warn: pendingCount > 0 },
        ].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-4 py-3 text-[13px] font-semibold border-b-2 transition-colors ${
              tab === t.id ? "border-[#1C2B4A] text-[#1C2B4A]" : "border-transparent text-gray-400 hover:text-gray-600"
            }`}>
            {t.label}
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
              t.warn ? "bg-amber-100 text-amber-700" : "bg-gray-100 text-gray-500"
            }`}>{t.count}</span>
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 p-5 overflow-y-auto">

        {/* ── Register tab ─────────────────────────────────────────────────── */}
        {tab === "register" && (
          <div className="flex flex-col gap-4">
            {/* Search */}
            <div className="relative max-w-sm">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              <input
                className="w-full pl-9 pr-3 py-2 text-[13px] border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#1C2B4A]/30 placeholder:text-gray-400"
                placeholder="Search by name or phone…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3">
                <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center">
                  <Ruler size={24} className="text-gray-400" />
                </div>
                <p className="text-[14px] font-semibold text-gray-500">No customers found</p>
                <p className="text-[12px] text-gray-400">Try a different search term</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {filtered.map(c => (
                  <button
                    key={c.id}
                    onClick={() => navigate(`/customers/${c.id}/measure`)}
                    className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 text-left hover:shadow-md hover:border-gray-200 transition-all group"
                  >
                    <div className="flex items-start gap-3">
                      <Avatar name={c.name} size={44} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[14px] font-bold text-[#1C2B4A] truncate">{c.name}</p>
                          <ChevronRight size={14} className="text-gray-300 group-hover:text-[#1C2B4A] transition-colors shrink-0" />
                        </div>
                        <p className="text-[12px] text-gray-400 mt-0.5">{c.phone}</p>
                        {c.email && <p className="text-[11px] text-gray-300 mt-0.5 truncate">{c.email}</p>}
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-gray-50 flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-gray-400">
                        <Ruler size={12} />
                        <span className="text-[11px]">
                          {c.totalOrders
                            ? `${c.totalOrders} order${c.totalOrders !== 1 ? "s" : ""}`
                            : "No orders yet"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-[#1C2B4A] px-2 py-0.5 bg-[#1C2B4A]/5 rounded-full">
                          Record →
                        </span>
                      </div>
                    </div>

                    <div className="mt-2 text-[10px] text-gray-300">
                      Added {format(new Date(c.createdAt), "d MMM yyyy")}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Needs Measurements tab ────────────────────────────────────────── */}
        {tab === "pending" && (
          <div className="flex flex-col gap-3">
            {pendingGroups.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3">
                <div className="w-14 h-14 rounded-full bg-green-50 flex items-center justify-center">
                  <CheckCircle size={24} className="text-green-500" />
                </div>
                <p className="text-[14px] font-semibold text-gray-600">All caught up!</p>
                <p className="text-[12px] text-gray-400">No active orders pending measurement recording</p>
              </div>
            ) : (
              <>
                {/* Info banner */}
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-center gap-2.5">
                  <AlertTriangle size={15} className="text-amber-500 shrink-0" />
                  <p className="text-[12px] text-amber-700">
                    These customers have active orders. Record their measurements so tailors can start work.
                  </p>
                </div>

                {/* Customer groups */}
                {pendingGroups.map(group => {
                  const first = group[0];
                  return (
                    <div key={first.customerId} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                      {/* Customer header */}
                      <div className="flex items-center justify-between p-4 border-b border-gray-50">
                        <div className="flex items-center gap-3">
                          <Avatar name={first.customerName} size={40} />
                          <div>
                            <p className="text-[14px] font-bold text-[#1C2B4A]">{first.customerName}</p>
                            {first.customerPhone && (
                              <p className="text-[11px] text-gray-400">{first.customerPhone}</p>
                            )}
                          </div>
                        </div>
                        <button
                          onClick={() => navigate(`/customers/${first.customerId}/measure?garment=${encodeURIComponent(first.garmentType)}`)}
                          className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#1C2B4A] text-white rounded-lg text-[12px] font-semibold hover:bg-[#243659] transition-colors"
                        >
                          <Ruler size={12} /> Record Measurements
                        </button>
                      </div>

                      {/* Orders for this customer */}
                      <div className="divide-y divide-gray-50">
                        {group.map(order => (
                          <div key={order.id} className="px-4 py-3 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-7 h-7 rounded-lg bg-[#1C2B4A]/5 flex items-center justify-center shrink-0">
                                <Clock size={12} className="text-[#1C2B4A]" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[12px] font-semibold text-[#1C2B4A]">
                                  {order.orderNumber} — {order.garmentType}
                                </p>
                                <p className="text-[11px] text-gray-400 mt-0.5">
                                  Created {format(new Date(order.createdAt), "d MMM yyyy")}
                                  {order.promisedDeliveryDate && (
                                    <> · Due {format(new Date(order.promisedDeliveryDate), "d MMM yyyy")}</>
                                  )}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {order.assignedStaffName && (
                                <span className="text-[11px] text-gray-400 hidden sm:block">{order.assignedStaffName}</span>
                              )}
                              <StatusBadge status={order.status} />
                              <button
                                onClick={() => navigate(`/customers/${order.customerId}/measure?garment=${encodeURIComponent(order.garmentType)}`)}
                                className="flex items-center gap-1 px-2.5 py-1 bg-[#1C2B4A]/5 text-[#1C2B4A] rounded-lg text-[11px] font-semibold hover:bg-[#1C2B4A]/10 transition-colors border border-[#1C2B4A]/10"
                              >
                                <Ruler size={10} /> Record
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
