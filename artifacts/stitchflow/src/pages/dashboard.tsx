import {
  useGetDashboardSummary, useGetRevenueTrend, useGetWorkerCapacity,
  useGetOrdersAtRisk, useGetOrdersKanban, useListProducts,
  useListStaff, useListPricingRules,
} from "@workspace/api-client-react";
import {
  LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import {
  Users, ClipboardList, AlertTriangle, UserCog, Package,
  Clock, CheckCircle, ChevronRight, Bell, CalendarDays, ChevronDown,
  IndianRupee, Scissors, X, Check,
} from "lucide-react";
import { useState } from "react";
import { useLocation } from "wouter";
import { format, parseISO } from "date-fns";
import { useAuth } from "@/contexts/AuthContext";

/* ──────────────────────────────────────────────── helpers ── */

const fmtINR = (n: number) =>
  "₹" + Math.round(n).toLocaleString("en-IN");

const fmtCompact = (n: number) =>
  n >= 100000 ? `₹${(n / 100000).toFixed(1)}L`
  : n >= 1000  ? `₹${(n / 1000).toFixed(1)}K`
  : `₹${n}`;

const STATUS_COLORS: Record<string, string> = {
  pending:            "#F59E0B",
  measurement:        "#8B5CF6",
  cutting:            "#3B82F6",
  stitching:          "#6366F1",
  trial:              "#10B981",
  ready_to_deliver:   "#F97316",
  delivered:          "#14B8A6",
  cancelled:          "#EF4444",
};

const STATUS_LABELS: Record<string, string> = {
  pending:            "Pending",
  measurement:        "Measurement",
  cutting:            "Cutting",
  stitching:          "Stitching",
  trial:              "Trial",
  ready_to_deliver:   "Ready to Deliver",
  delivered:          "Delivered",
  cancelled:          "Cancelled",
};

function statusColor(s: string) {
  return STATUS_COLORS[s] ?? STATUS_COLORS[s.toLowerCase().replace(/\s+/g, "_")] ?? "#9CA3AF";
}
function statusLabel(s: string) {
  return STATUS_LABELS[s] ?? STATUS_LABELS[s.toLowerCase().replace(/\s+/g, "_")] ?? s;
}

/* ──────────────────────────────────────────────── stat card ── */

interface StatCardProps {
  label: string;
  value: string | number;
  sub?: string;
  subColor?: string;
  iconBg: string;
  iconColor: string;
  Icon: React.ElementType;
  extra?: React.ReactNode;
}

function StatCard({ label, value, sub, subColor, iconBg, iconColor, Icon, extra }: StatCardProps) {
  return (
    <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div
          className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: iconBg }}
        >
          <Icon size={17} style={{ color: iconColor }} />
        </div>
        {extra}
      </div>
      <div>
        <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wide leading-none mb-1">{label}</p>
        <p className="text-2xl font-bold text-[#1C2B4A] leading-none">{value}</p>
        {sub && (
          <p className="text-[11px] mt-1 font-medium" style={{ color: subColor ?? "#6B7280" }}>
            {sub}
          </p>
        )}
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────── mini sparkline ── */

function Sparkline({ data }: { data: number[] }) {
  const pts = data.slice(-7);
  if (pts.length < 2) return null;
  const w = 72, h = 32;
  const max = Math.max(...pts), min = Math.min(...pts);
  const range = max - min || 1;
  const points = pts.map((v, i) => {
    const x = (i / (pts.length - 1)) * w;
    const y = h - ((v - min) / range) * (h - 4) - 2;
    return `${x},${y}`;
  }).join(" ");
  return (
    <svg width={w} height={h} className="shrink-0">
      <polyline
        points={points}
        fill="none"
        stroke="#8B5CF6"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}


/* ──────────────────────────────────────────────── status badge ── */

function StatusBadge({ status }: { status: string }) {
  const color = statusColor(status);
  return (
    <span
      className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
      style={{ background: color + "22", color }}
    >
      {statusLabel(status)}
    </span>
  );
}

/* ──────────────────────────────────────────────── page ── */

export default function DashboardPage() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { data: summary } = useGetDashboardSummary();
  const { data: trend }   = useGetRevenueTrend();
  const { data: capacity } = useGetWorkerCapacity();
  const { data: atRisk }  = useGetOrdersAtRisk();
  const { data: kanban }  = useGetOrdersKanban();
  const { data: lowStockResp } = useListProducts({ lowStock: true } as Parameters<typeof useListProducts>[0]);
  const { data: staffList }    = useListStaff();
  const { data: pricingRules } = useListPricingRules();

  const [onboardDismissed, setOnboardDismissed] = useState(() =>
    localStorage.getItem("sf_onboard_dismissed") === "1"
  );

  // Onboarding checklist steps
  const hasStaff    = (staffList?.length    ?? 0) > 0;
  const hasPricing  = (pricingRules?.length ?? 0) > 0;
  const hasOrders   = (kanban?.columns ?? []).flatMap(c => c.orders).length > 0;
  const onboardSteps = [
    { label: "Shop created",           done: true,       path: null,           hint: "Your account is set up" },
    { label: "Add a staff member",     done: hasStaff,   path: "/staff",       hint: "Add tailors & helpers who'll work on orders" },
    { label: "Set up pricing rules",   done: hasPricing, path: "/pricing",     hint: "Define base prices for each garment type" },
    { label: "Create your first order",done: hasOrders,  path: "/orders",      hint: "Take your first customer order" },
  ];
  const onboardDone    = onboardSteps.every(s => s.done);
  const onboardPct     = Math.round(onboardSteps.filter(s => s.done).length / onboardSteps.length * 100);
  const showOnboard    = !onboardDismissed && !onboardDone;

  const trendData = (trend ?? []).map(t => ({ day: t.month, revenue: t.revenue, orders: t.orderCount }));

  const totalRevenue   = summary?.monthRevenue ?? 0;
  const avgDaily       = trendData.length ? Math.round(totalRevenue / trendData.length) : 0;
  const highestEntry   = trendData.reduce<typeof trendData[0] | null>((m, t) => (!m || t.revenue > m.revenue) ? t : m, null);
  const ordersCompleted = trendData.reduce((s, t) => s + t.orders, 0);

  const kanbanCols   = kanban?.columns ?? [];
  const statusSlices = kanbanCols
    .map(col => ({ name: col.status, label: col.label, count: col.orders.length }))
    .filter(s => s.count > 0);
  const totalKanban  = statusSlices.reduce((s, x) => s + x.count, 0);

  const allOrders = kanbanCols.flatMap(c => c.orders);
  const recentOrders = [...allOrders]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 4);

  const lowStockItems = (() => {
    const r = lowStockResp as { products?: Array<{ id: number; name: string; stockQuantity: number; category: string }> } | null | undefined;
    return r?.products ?? [];
  })();

  const initials = user?.name
    ? user.name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
    : "SF";

  const deliveries = (atRisk ?? []).slice(0, 3);

  return (
    <div className="min-h-full bg-[#F8F6F3]">

      {/* ── Header ── */}
      <header className="bg-white border-b border-gray-200 px-6 py-3.5 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-[17px] font-bold text-[#1C2B4A] leading-none">Dashboard</h1>
          <p className="text-[12px] text-gray-500 mt-0.5">Overview of your boutique's performance</p>
        </div>
        <div className="flex items-center gap-2.5">
          <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 transition-colors text-[12px] text-gray-700">
            <CalendarDays size={13} className="text-gray-400" />
            <span className="font-medium">This Month</span>
            <ChevronDown size={12} className="text-gray-400" />
          </button>
          <div className="relative">
            <button className="w-8 h-8 flex items-center justify-center rounded-full border border-gray-200 hover:bg-gray-50 transition-colors">
              <Bell size={15} className="text-gray-600" />
            </button>
            {(summary?.ordersAtRiskCount ?? 0) > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                {summary!.ordersAtRiskCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 pl-1 cursor-pointer group">
            <div className="w-8 h-8 rounded-full bg-[#C8963E] flex items-center justify-center text-white text-[11px] font-bold shrink-0">
              {initials}
            </div>
            <div>
              <p className="text-[12px] font-semibold text-[#1C2B4A] leading-none">{user?.name ?? "User"}</p>
              <p className="text-[10px] text-gray-500 leading-none mt-0.5 capitalize">{user?.role}</p>
            </div>
            <ChevronDown size={12} className="text-gray-400 group-hover:text-gray-700 transition-colors" />
          </div>
        </div>
      </header>

      <div className="p-5 space-y-5 max-w-screen-2xl">

        {/* ── Onboarding checklist ── */}
        {showOnboard && (
          <div className="bg-white border border-[#C8963E]/30 rounded-xl shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-[#1C2B4A]/5 to-[#C8963E]/10 border-b border-[#C8963E]/20">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#C8963E]/15 flex items-center justify-center">
                  <Scissors size={16} className="text-[#C8963E]" />
                </div>
                <div>
                  <p className="text-[13px] font-bold text-[#1C2B4A]">Set up your boutique</p>
                  <p className="text-[11px] text-gray-500">{onboardPct}% complete · {onboardSteps.filter(s => !s.done).length} step{onboardSteps.filter(s => !s.done).length !== 1 ? "s" : ""} remaining</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-28 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                  <div className="h-full bg-[#C8963E] rounded-full transition-all" style={{ width: `${onboardPct}%` }} />
                </div>
                <button onClick={() => { setOnboardDismissed(true); localStorage.setItem("sf_onboard_dismissed","1"); }}
                  className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors">
                  <X size={14} />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-gray-100">
              {onboardSteps.map((step) => (
                <div key={step.label}
                  className={`flex flex-col gap-1.5 px-4 py-3.5 transition-colors ${step.done ? "opacity-60" : step.path ? "hover:bg-[#F8F6F3] cursor-pointer" : ""}`}
                  onClick={() => !step.done && step.path && navigate(step.path)}>
                  <div className="flex items-center gap-2">
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${step.done ? "bg-emerald-500" : "border-2 border-gray-300"}`}>
                      {step.done && <Check size={11} className="text-white" strokeWidth={3} />}
                    </div>
                    <p className={`text-[12px] font-semibold ${step.done ? "text-gray-400 line-through" : "text-[#1C2B4A]"}`}>{step.label}</p>
                  </div>
                  <p className="text-[11px] text-gray-400 pl-7">{step.hint}</p>
                  {!step.done && step.path && (
                    <p className="text-[11px] font-semibold text-[#C8963E] pl-7 flex items-center gap-1">
                      Go <ChevronRight size={11} />
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Stat cards ── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard
            label="Total Customers"
            value={summary?.totalCustomers ?? "—"}
            sub="+12 this month ↑"
            subColor="#16A34A"
            iconBg="#EFF6FF"
            iconColor="#3B82F6"
            Icon={Users}
          />
          <StatCard
            label="Active Orders"
            value={summary?.activeOrders ?? "—"}
            sub="+5 from yesterday"
            subColor="#16A34A"
            iconBg="#F0FDFA"
            iconColor="#14B8A6"
            Icon={ClipboardList}
          />
          <StatCard
            label="Overdue Orders"
            value={summary?.overdueOrders ?? "—"}
            sub={summary?.ordersAtRiskCount ? `${summary.ordersAtRiskCount} need attention` : "All on track"}
            subColor={summary?.overdueOrders ? "#EF4444" : "#16A34A"}
            iconBg="#FEF2F2"
            iconColor="#EF4444"
            Icon={AlertTriangle}
          />
          <StatCard
            label="Month Revenue"
            value={summary ? fmtINR(summary.monthRevenue) : "—"}
            sub={summary ? `Today: ${fmtCompact(summary.todayRevenue)}` : undefined}
            subColor="#8B5CF6"
            iconBg="#F5F3FF"
            iconColor="#8B5CF6"
            Icon={IndianRupee}
            extra={<Sparkline data={trendData.map(t => t.revenue)} />}
          />
          <StatCard
            label="Pending Orders"
            value={summary?.pendingOrders ?? "—"}
            sub="Ready to schedule"
            iconBg="#FFFBEB"
            iconColor="#F59E0B"
            Icon={Clock}
          />
          <StatCard
            label="Staff Members"
            value={summary?.staffCount ?? "—"}
            sub={capacity && capacity.length ? capacity.slice(0, 3).map(w => w.name.split(" ")[0]).join(" · ") : "Active team"}
            iconBg="#F0FDF4"
            iconColor="#22C55E"
            Icon={UserCog}
          />
          <StatCard
            label="Low Stock Items"
            value={summary?.lowStockCount ?? "—"}
            sub={summary && summary.lowStockCount > 0 ? "Reorder soon" : "Stock is fine"}
            subColor={summary && summary.lowStockCount > 0 ? "#F97316" : "#16A34A"}
            iconBg="#FFF7ED"
            iconColor="#F97316"
            Icon={Package}
          />
          <StatCard
            label="Delivery Accuracy"
            value={summary?.avgDeliveryAccuracy != null ? `${Math.round(summary.avgDeliveryAccuracy)}%` : "—"}
            sub="+8% vs last month"
            subColor="#16A34A"
            iconBg="#ECFDF5"
            iconColor="#10B981"
            Icon={CheckCircle}
          />
        </div>

        {/* ── Charts row ── */}
        <div className="grid grid-cols-12 gap-4">

          {/* Revenue Trend */}
          <div className="col-span-12 lg:col-span-5 bg-white rounded-xl shadow-sm border border-gray-100 p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[13px] font-bold text-[#1C2B4A]">Revenue Trend</h2>
              <button className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 text-[11px] text-gray-600 hover:bg-gray-50 transition-colors">
                This Month <ChevronDown size={11} className="text-gray-400" />
              </button>
            </div>
            {trendData.length === 0 ? (
              <div className="h-44 flex items-center justify-center text-sm text-gray-400">No revenue data yet</div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height={180}>
                  <LineChart data={trendData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#9CA3AF" }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} tickLine={false} axisLine={false} tickFormatter={v => fmtCompact(v as number)} />
                    <Tooltip
                      formatter={(v: number) => [fmtINR(v), "Revenue"]}
                      contentStyle={{ background: "#fff", border: "1px solid #E5E7EB", borderRadius: 8, fontSize: 11 }}
                    />
                    <Line type="monotone" dataKey="revenue" stroke="#1C2B4A" strokeWidth={2.5} dot={false} activeDot={{ r: 4, fill: "#1C2B4A" }} />
                  </LineChart>
                </ResponsiveContainer>
                <div className="grid grid-cols-4 divide-x divide-gray-100 mt-3 pt-3 border-t border-gray-100">
                  {[
                    { label: "Total Revenue",    value: fmtCompact(totalRevenue) },
                    { label: "Avg. Daily",        value: fmtCompact(avgDaily) },
                    { label: "Highest Day",       value: highestEntry ? highestEntry.day : "—" },
                    { label: "Orders Done",       value: ordersCompleted },
                  ].map(s => (
                    <div key={s.label} className="px-3 first:pl-0">
                      <p className="text-[9px] font-medium text-gray-400 uppercase tracking-wide">{s.label}</p>
                      <p className="text-[13px] font-bold text-[#1C2B4A] mt-0.5">{s.value}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Orders by Status */}
          <div className="col-span-12 lg:col-span-4 bg-white rounded-xl shadow-sm border border-gray-100 p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[13px] font-bold text-[#1C2B4A]">Orders by Status</h2>
            </div>
            {statusSlices.length === 0 ? (
              <div className="h-44 flex items-center justify-center text-sm text-gray-400">No orders yet</div>
            ) : (
              <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
                <div className="relative shrink-0 w-[160px] h-[160px]">
                  <ResponsiveContainer width={160} height={160}>
                    <PieChart>
                      <Pie
                        data={statusSlices.map(s => ({ ...s, value: s.count }))}
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={72}
                        paddingAngle={2}
                        dataKey="value"
                      >
                        {statusSlices.map(s => (
                          <Cell key={s.name} fill={statusColor(s.name)} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <p className="text-[22px] font-bold text-[#1C2B4A] leading-none">{totalKanban}</p>
                    <p className="text-[10px] text-gray-400 mt-0.5">Total Orders</p>
                  </div>
                </div>
                <div className="w-full sm:flex-1 grid grid-cols-2 sm:grid-cols-1 gap-x-3 gap-y-1.5">
                  {statusSlices.map(s => {
                    const pct = totalKanban ? Math.round((s.count / totalKanban) * 100) : 0;
                    return (
                      <div key={s.name} className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full shrink-0" style={{ background: statusColor(s.name) }} />
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] text-gray-700 truncate">{s.label}</p>
                        </div>
                        <span className="text-[11px] font-semibold text-[#1C2B4A]">{s.count}</span>
                        <span className="text-[10px] text-gray-400 w-7 text-right">{pct}%</span>
                      </div>
                    );
                  })}
                  <a href="/orders" className="col-span-2 sm:col-span-1 flex items-center gap-1 text-[11px] text-[#1C2B4A] font-semibold mt-1 hover:opacity-70 transition-opacity">
                    View all orders <ChevronRight size={12} />
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Team Capacity */}
          <div className="col-span-12 lg:col-span-3 bg-white rounded-xl shadow-sm border border-gray-100 p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[13px] font-bold text-[#1C2B4A]">Team Capacity</h2>
              <a href="/staff" className="text-[11px] text-gray-500 hover:text-[#1C2B4A] transition-colors flex items-center gap-0.5">
                View all <ChevronRight size={11} />
              </a>
            </div>
            {!capacity || capacity.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-8">No staff data</p>
            ) : (
              <div className="space-y-3">
                {capacity.slice(0, 5).map(w => {
                  const pct = Math.min(100, Math.round((w.assignedOrders / Math.max(w.capacity, 1)) * 100));
                  const isHigh = pct >= 90;
                  const isMed  = pct >= 60;
                  const barColor = isHigh ? "#EF4444" : isMed ? "#F59E0B" : "#1C2B4A";
                  const wInitials = w.name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
                  return (
                    <div key={w.staffId}>
                      <div className="flex items-center gap-2 mb-1">
                        <div
                          className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0"
                          style={{ background: barColor + "CC" }}
                        >
                          {wInitials}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] font-semibold text-[#1C2B4A] truncate">{w.name.split(" ")[0]}</p>
                          <p className="text-[9px] text-gray-400 capitalize">{w.role}</p>
                        </div>
                        <span className="text-[10px] font-semibold text-gray-600 shrink-0">
                          {w.assignedOrders}/{w.capacity}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${pct}%`, background: barColor }}
                        />
                      </div>
                    </div>
                  );
                })}
                <div className="flex items-center gap-3 pt-1">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-sm bg-[#1C2B4A]" />
                    <span className="text-[10px] text-gray-400">Assigned</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-sm bg-gray-100" />
                    <span className="text-[10px] text-gray-400">Available</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── Bottom row ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

          {/* Upcoming Deliveries */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[13px] font-bold text-[#1C2B4A]">Upcoming Deliveries</h2>
              <a href="/orders" className="text-[11px] text-gray-500 hover:text-[#1C2B4A] flex items-center gap-0.5 transition-colors">
                View all <ChevronRight size={11} />
              </a>
            </div>
            {deliveries.length === 0 ? (
              <div className="py-8 text-center text-sm text-gray-400">No upcoming deliveries</div>
            ) : (
              <div className="space-y-3">
                {deliveries.map((order, i) => {
                  const delivDate = order.promisedDeliveryDate
                    ? parseISO(order.promisedDeliveryDate) : null;
                  const colors = [
                    { bg: "#EFF6FF", text: "#1D4ED8" },
                    { bg: "#F5F3FF", text: "#6D28D9" },
                    { bg: "#FFF7ED", text: "#B45309" },
                  ];
                  const c = colors[i % colors.length];
                  return (
                    <div key={order.id} className="flex items-start gap-3">
                      <div
                        className="w-10 h-10 rounded-xl flex flex-col items-center justify-center shrink-0 text-center"
                        style={{ background: c.bg }}
                      >
                        {delivDate ? (
                          <>
                            <p className="text-[8px] font-bold uppercase leading-none" style={{ color: c.text }}>
                              {format(delivDate, "MMM")}
                            </p>
                            <p className="text-[14px] font-bold leading-none" style={{ color: c.text }}>
                              {format(delivDate, "d")}
                            </p>
                          </>
                        ) : (
                          <p className="text-[10px] font-bold" style={{ color: c.text }}>—</p>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[12px] font-semibold text-[#1C2B4A] truncate">
                          {order.orderNumber}
                        </p>
                        <p className="text-[11px] text-gray-500 truncate">
                          {order.garmentType} · {order.customerName}
                        </p>
                        <StatusBadge status={order.status} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Low Stock Alert */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[13px] font-bold text-[#1C2B4A]">Low Stock Alert</h2>
              <a href="/inventory" className="text-[11px] text-gray-500 hover:text-[#1C2B4A] flex items-center gap-0.5 transition-colors">
                View all <ChevronRight size={11} />
              </a>
            </div>
            {lowStockItems.length === 0 ? (
              <div className="py-8 text-center">
                <CheckCircle size={24} className="mx-auto text-emerald-400 mb-2" />
                <p className="text-sm text-gray-400">All stock levels are fine</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {lowStockItems.slice(0, 5).map((p, i) => {
                  const swatchColors = ["#EF4444", "#3B82F6", "#F59E0B", "#8B5CF6", "#10B981"];
                  const swatchColor = swatchColors[i % swatchColors.length];
                  return (
                    <div key={p.id} className="flex items-center gap-3">
                      <div
                        className="w-8 h-8 rounded-lg shrink-0"
                        style={{ background: swatchColor + "22", border: `2px solid ${swatchColor}33` }}
                      >
                        <div className="w-full h-full flex items-center justify-center">
                          <Package size={13} style={{ color: swatchColor }} />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[12px] font-semibold text-[#1C2B4A] truncate">{p.name}</p>
                        <p className="text-[11px] text-red-500">
                          Only {p.stockQuantity} left
                        </p>
                      </div>
                      <ChevronRight size={14} className="text-gray-300 shrink-0" />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent Orders */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[13px] font-bold text-[#1C2B4A]">Recent Orders</h2>
              <a href="/orders" className="text-[11px] text-gray-500 hover:text-[#1C2B4A] flex items-center gap-0.5 transition-colors">
                View all <ChevronRight size={11} />
              </a>
            </div>
            {recentOrders.length === 0 ? (
              <div className="py-8 text-center text-sm text-gray-400">No orders yet</div>
            ) : (
              <div className="space-y-0 divide-y divide-gray-50">
                {recentOrders.map(order => (
                  <div key={order.id} className="flex items-center gap-2.5 py-2.5">
                    <div className="flex-1 min-w-0">
                      <p className="text-[12px] font-semibold text-[#1C2B4A] truncate">{order.orderNumber}</p>
                      <p className="text-[11px] text-gray-500 truncate">{order.customerName}</p>
                    </div>
                    <StatusBadge status={order.status} />
                    {order.totalAmount != null && (
                      <p className="text-[12px] font-bold text-[#1C2B4A] shrink-0">
                        {fmtCompact(order.totalAmount as number)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
