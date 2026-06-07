import { useGetDashboardSummary, useGetRevenueTrend, useGetWorkerCapacity, useGetOrdersAtRisk, useGetRecentActivity } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  RadialBarChart, RadialBar, PolarAngleAxis, Legend,
} from "recharts";
import { Users, ClipboardList, AlertTriangle, TrendingUp, Package, UserCog, Clock, CheckCircle } from "lucide-react";
import { format, parseISO } from "date-fns";

function StatCard({
  title, value, icon: Icon, sub, color = "primary",
}: {
  title: string;
  value: string | number;
  icon: React.ElementType;
  sub?: string;
  color?: string;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{title}</p>
            <p className="text-2xl font-bold text-foreground mt-1">{value}</p>
            {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
          </div>
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${color === "accent" ? "bg-accent/15 text-accent" : color === "destructive" ? "bg-destructive/15 text-destructive" : "bg-primary/10 text-primary"}`}>
            <Icon size={18} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

const fmt = (n: number) =>
  n >= 100000 ? `₹${(n / 100000).toFixed(1)}L` : n >= 1000 ? `₹${(n / 1000).toFixed(1)}K` : `₹${n}`;

export default function DashboardPage() {
  const { data: summary } = useGetDashboardSummary();
  const { data: trend } = useGetRevenueTrend();
  const { data: capacity } = useGetWorkerCapacity();
  const { data: atRisk } = useGetOrdersAtRisk();
  const { data: activity } = useGetRecentActivity();

  const trendData = (trend ?? []).map(t => ({
    month: t.month,
    revenue: t.revenue,
    orders: t.orderCount,
  }));

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Overview of your boutique's performance</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Customers"
          value={summary?.totalCustomers ?? "—"}
          icon={Users}
        />
        <StatCard
          title="Active Orders"
          value={summary?.activeOrders ?? "—"}
          icon={ClipboardList}
          color="accent"
        />
        <StatCard
          title="Overdue Orders"
          value={summary?.overdueOrders ?? "—"}
          icon={AlertTriangle}
          color="destructive"
        />
        <StatCard
          title="Month Revenue"
          value={summary ? fmt(summary.monthRevenue) : "—"}
          icon={TrendingUp}
          sub={summary ? `Today: ${fmt(summary.todayRevenue)}` : undefined}
          color="accent"
        />
        <StatCard
          title="Pending Orders"
          value={summary?.pendingOrders ?? "—"}
          icon={Clock}
        />
        <StatCard
          title="Staff Members"
          value={summary?.staffCount ?? "—"}
          icon={UserCog}
        />
        <StatCard
          title="Low Stock Items"
          value={summary?.lowStockCount ?? "—"}
          icon={Package}
          color={summary && summary.lowStockCount > 0 ? "destructive" : "primary"}
        />
        <StatCard
          title="Delivery Accuracy"
          value={summary?.avgDeliveryAccuracy != null ? `${Math.round(summary.avgDeliveryAccuracy)}%` : "—"}
          icon={CheckCircle}
          color="accent"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue trend chart */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Revenue Trend</CardTitle>
          </CardHeader>
          <CardContent>
            {trendData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">No revenue data yet</div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={trendData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1C2B4A" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#1C2B4A" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} />
                  <YAxis tickFormatter={v => fmt(v as number)} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} width={60} />
                  <Tooltip
                    formatter={(v: number) => [fmt(v), "Revenue"]}
                    contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                  />
                  <Area type="monotone" dataKey="revenue" stroke="#1C2B4A" strokeWidth={2} fill="url(#revGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Worker capacity gauge */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Team Capacity</CardTitle>
          </CardHeader>
          <CardContent>
            {!capacity || capacity.length === 0 ? (
              <p className="text-sm text-muted-foreground">No staff data</p>
            ) : (() => {
              const gaugeData = capacity.slice(0, 5).map(w => ({
                name: w.name.split(" ")[0],
                value: Math.min(100, Math.round((w.assignedOrders / Math.max(w.capacity, 1)) * 100)),
                fill: w.assignedOrders / Math.max(w.capacity, 1) >= 0.9
                  ? "#ef4444"
                  : w.assignedOrders / Math.max(w.capacity, 1) >= 0.6
                  ? "#C8963E"
                  : "#1C2B4A",
              }));
              return (
                <ResponsiveContainer width="100%" height={210}>
                  <RadialBarChart
                    innerRadius="20%"
                    outerRadius="90%"
                    data={gaugeData}
                    startAngle={90}
                    endAngle={-270}
                  >
                    <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
                    <RadialBar
                      dataKey="value"
                      angleAxisId={0}
                      background={{ fill: "hsl(var(--muted))" }}
                      cornerRadius={4}
                      label={{ position: "insideStart", fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                    />
                    <Tooltip
                      formatter={(v: number) => [`${v}% capacity`, ""]}
                      contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                    />
                    <Legend
                      iconType="circle"
                      iconSize={8}
                      formatter={(value) => <span style={{ fontSize: 11, color: "hsl(var(--foreground))" }}>{value}</span>}
                    />
                  </RadialBarChart>
                </ResponsiveContainer>
              );
            })()}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* At-risk orders */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle size={15} className="text-destructive" /> Orders at Risk
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!atRisk || atRisk.length === 0 ? (
              <p className="text-sm text-muted-foreground">No at-risk orders</p>
            ) : (
              <div className="space-y-3">
                {atRisk.slice(0, 5).map(order => (
                  <div key={order.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                    <div>
                      <p className="text-sm font-medium text-foreground">{order.orderNumber}</p>
                      <p className="text-xs text-muted-foreground">{order.customerName} · {order.garmentType}</p>
                    </div>
                    <div className="text-right">
                      <Badge variant="destructive" className="text-xs">{order.status}</Badge>
                      {order.promisedDeliveryDate && (
                        <p className="text-xs text-muted-foreground mt-1">Due {format(parseISO(order.promisedDeliveryDate), "MMM d")}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent activity */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            {!activity || activity.length === 0 ? (
              <p className="text-sm text-muted-foreground">No recent activity</p>
            ) : (
              <div className="space-y-3">
                {activity.slice(0, 6).map(item => (
                  <div key={item.id} className="flex gap-3 py-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-accent mt-2 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-foreground leading-snug">{item.description}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {format(parseISO(item.timestamp), "MMM d, h:mm a")}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
