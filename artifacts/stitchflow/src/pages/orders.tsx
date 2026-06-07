import { useState } from "react";
import { useGetOrdersKanban, useUpdateOrderStatus, useCreateOrder, useListCustomers, useListStaff } from "@workspace/api-client-react";
import type { Order, KanbanColumn } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Plus, AlertTriangle, Clock, User2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { getGetOrdersKanbanQueryKey } from "@workspace/api-client-react";

const PRIORITY_COLORS: Record<string, string> = {
  urgent: "bg-red-100 text-red-700 border-red-200",
  high: "bg-orange-100 text-orange-700 border-orange-200",
  normal: "bg-blue-100 text-blue-700 border-blue-200",
  low: "bg-gray-100 text-gray-600 border-gray-200",
};

const STATUS_COLORS: Record<string, string> = {
  received: "bg-slate-100 text-slate-700",
  cutting: "bg-amber-100 text-amber-700",
  stitching: "bg-blue-100 text-blue-700",
  finishing: "bg-purple-100 text-purple-700",
  quality_check: "bg-indigo-100 text-indigo-700",
  ready: "bg-green-100 text-green-700",
  delivered: "bg-emerald-100 text-emerald-700",
  cancelled: "bg-red-100 text-red-700",
};

function OrderCard({ order, onDragStart }: { order: Order; onDragStart: (id: number) => void }) {
  const isOverdue = order.promisedDeliveryDate && new Date(order.promisedDeliveryDate) < new Date() && order.status !== "delivered";

  return (
    <div
      draggable
      onDragStart={() => onDragStart(order.id)}
      className="bg-card rounded-lg border border-card-border p-3 shadow-xs cursor-grab active:cursor-grabbing hover:shadow-sm transition-shadow"
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <span className="text-xs font-mono text-muted-foreground">{order.orderNumber}</span>
        <span className={`text-xs px-1.5 py-0.5 rounded border font-medium ${PRIORITY_COLORS[order.priority] ?? PRIORITY_COLORS.normal}`}>
          {order.priority}
        </span>
      </div>

      <p className="text-sm font-medium text-foreground leading-tight">{order.customerName}</p>
      <p className="text-xs text-muted-foreground mt-0.5">{order.garmentType}</p>

      <div className="mt-2.5 flex items-center justify-between">
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          {order.assignedStaffName && (
            <><User2 size={11} /> <span>{order.assignedStaffName}</span></>
          )}
        </div>
        {order.promisedDeliveryDate && (
          <div className={`flex items-center gap-1 text-xs ${isOverdue ? "text-destructive font-medium" : "text-muted-foreground"}`}>
            {isOverdue && <AlertTriangle size={11} />}
            <Clock size={11} />
            {format(parseISO(order.promisedDeliveryDate), "MMM d")}
          </div>
        )}
      </div>

      {order.totalAmount != null && (
        <div className="mt-2 text-xs text-muted-foreground border-t border-border pt-1.5 flex justify-between">
          <span>₹{order.totalAmount.toLocaleString()}</span>
          {order.paidAmount != null && order.totalAmount > 0 && (
            <span className={order.paidAmount >= order.totalAmount ? "text-green-600" : "text-amber-600"}>
              {Math.round((order.paidAmount / order.totalAmount) * 100)}% paid
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function KanbanCol({
  col, onDragStart, onDrop, onDragOver,
}: {
  col: KanbanColumn;
  onDragStart: (id: number) => void;
  onDrop: (status: string) => void;
  onDragOver: (e: React.DragEvent) => void;
}) {
  const [over, setOver] = useState(false);

  return (
    <div
      className={`flex flex-col w-64 shrink-0 rounded-xl border-2 transition-colors ${over ? "border-accent/60 bg-accent/5" : "border-transparent bg-muted/50"}`}
      onDragOver={e => { e.preventDefault(); setOver(true); onDragOver(e); }}
      onDragLeave={() => setOver(false)}
      onDrop={() => { setOver(false); onDrop(col.status); }}
    >
      <div className="flex items-center justify-between px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[col.status] ?? "bg-gray-100 text-gray-600"}`}>
            {col.label}
          </span>
          <span className="text-xs text-muted-foreground font-medium">{col.orders.length}</span>
        </div>
      </div>
      <div className="flex-1 px-2 pb-3 space-y-2 min-h-[80px] overflow-y-auto max-h-[calc(100vh-220px)]">
        {col.orders.map(o => (
          <OrderCard key={o.id} order={o} onDragStart={onDragStart} />
        ))}
      </div>
    </div>
  );
}

const GARMENT_TYPES = ["Blouse", "Salwar Kameez", "Lehenga", "Saree", "Kurta", "Blazer", "Shirt", "Trousers", "Dress", "Other"];

export default function OrdersPage() {
  const qc = useQueryClient();
  const { data: kanban, isLoading } = useGetOrdersKanban();
  const { data: customers } = useListCustomers({ limit: 200 });
  const { data: staff } = useListStaff();
  const { mutate: updateStatus } = useUpdateOrderStatus();
  const { mutate: createOrder, isPending: creating } = useCreateOrder();

  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [newOrder, setNewOrder] = useState({
    customerId: "",
    garmentType: "",
    priority: "normal",
    assignedStaffId: "",
    promisedDeliveryDate: "",
    advanceAmount: "",
    totalAmount: "",
    notes: "",
  });

  const handleDrop = (targetStatus: string) => {
    if (draggedId == null) return;
    updateStatus(
      { id: draggedId, data: { status: targetStatus } },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getGetOrdersKanbanQueryKey() });
        },
      }
    );
    setDraggedId(null);
  };

  const handleCreate = () => {
    if (!newOrder.customerId || !newOrder.garmentType) return;
    createOrder(
      {
        data: {
          customerId: parseInt(newOrder.customerId),
          garmentType: newOrder.garmentType,
          priority: newOrder.priority,
          assignedStaffId: (newOrder.assignedStaffId && newOrder.assignedStaffId !== "none") ? parseInt(newOrder.assignedStaffId) : undefined,
          promisedDeliveryDate: newOrder.promisedDeliveryDate || undefined,
          advanceAmount: newOrder.advanceAmount ? parseFloat(newOrder.advanceAmount) : undefined,
          totalAmount: newOrder.totalAmount ? parseFloat(newOrder.totalAmount) : undefined,
          notes: newOrder.notes || undefined,
        },
      },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getGetOrdersKanbanQueryKey() });
          setShowNew(false);
          setNewOrder({ customerId: "", garmentType: "", priority: "normal", assignedStaffId: "", promisedDeliveryDate: "", advanceAmount: "", totalAmount: "", notes: "" });
        },
      }
    );
  };

  const set = (f: keyof typeof newOrder) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setNewOrder(p => ({ ...p, [f]: e.target.value }));

  return (
    <div className="p-6 h-full flex flex-col">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Orders</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Drag cards between columns to update status</p>
        </div>
        <Button onClick={() => setShowNew(true)} className="gap-2">
          <Plus size={16} /> New Order
        </Button>
      </div>

      {isLoading ? (
        <div className="flex-1 flex items-center justify-center text-muted-foreground">Loading board…</div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4 flex-1">
          {(kanban?.columns ?? []).map(col => (
            <KanbanCol
              key={col.status}
              col={col}
              onDragStart={setDraggedId}
              onDrop={handleDrop}
              onDragOver={e => e.preventDefault()}
            />
          ))}
        </div>
      )}

      <Dialog open={showNew} onOpenChange={setShowNew}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New Order</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Customer *</Label>
              <Select value={newOrder.customerId} onValueChange={v => setNewOrder(p => ({ ...p, customerId: v }))}>
                <SelectTrigger><SelectValue placeholder="Select customer" /></SelectTrigger>
                <SelectContent>
                  {(customers?.data ?? []).map(c => (
                    <SelectItem key={c.id} value={String(c.id)}>{c.name} — {c.phone}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Garment type *</Label>
                <Select value={newOrder.garmentType} onValueChange={v => setNewOrder(p => ({ ...p, garmentType: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {GARMENT_TYPES.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Priority</Label>
                <Select value={newOrder.priority} onValueChange={v => setNewOrder(p => ({ ...p, priority: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Assign to</Label>
                <Select value={newOrder.assignedStaffId} onValueChange={v => setNewOrder(p => ({ ...p, assignedStaffId: v }))}>
                  <SelectTrigger><SelectValue placeholder="Unassigned" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Unassigned</SelectItem>
                    {(staff ?? []).map(s => (
                      <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Delivery date</Label>
                <Input type="date" value={newOrder.promisedDeliveryDate} onChange={set("promisedDeliveryDate")} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Total amount (₹)</Label>
                <Input type="number" placeholder="0" value={newOrder.totalAmount} onChange={set("totalAmount")} />
              </div>
              <div className="space-y-1.5">
                <Label>Advance paid (₹)</Label>
                <Input type="number" placeholder="0" value={newOrder.advanceAmount} onChange={set("advanceAmount")} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Textarea placeholder="Fabric details, special instructions…" value={newOrder.notes} onChange={set("notes")} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNew(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={creating || !newOrder.customerId || !newOrder.garmentType}>
              {creating ? "Creating…" : "Create Order"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
