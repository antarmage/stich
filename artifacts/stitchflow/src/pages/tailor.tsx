import React, { useState, useEffect, useRef } from "react";
import { format, isToday, isPast, parseISO } from "date-fns";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import {
  Scissors, Clock, AlertTriangle, CheckCircle2, Ruler,
  ChevronRight, X, ArrowRight, Star, ClipboardCheck,
  Flame, Calendar, Eye, Package, AlertCircle, Layers, ZapOff,
  Share2, Play, Square, Timer, Printer, ScanLine, Search,
} from "lucide-react";
import { PrintTag } from "@/components/PrintTag";
import {
  useGetOrdersKanban,
  useListStaff,
  useUpdateOrderStatus,
  getListMeasurementsQueryOptions,
  useListMeasurements,
  useGetOrderStages,
  useUpdateOrderStage,
} from "@workspace/api-client-react";
import { Order, StaffMember, Measurement, ProductionStage } from "@workspace/api-client-react";

// ── Stage helpers ────────────────────────────────────────────────────────────
const STAGE_ORDER = ["pending","in_progress","cutting","stitching","finishing","delivered"];
const STAGE_LABELS: Record<string, string> = {
  pending: "Pending", in_progress: "In Progress", cutting: "Cutting",
  stitching: "Stitching", finishing: "Finishing", delivered: "Delivered",
};
const NEXT_STAGE: Record<string, string> = {
  pending: "in_progress", in_progress: "cutting", cutting: "stitching",
  stitching: "finishing", finishing: "delivered",
};
const STAGE_COLOR: Record<string, { bg: string; text: string; dot: string }> = {
  pending:     { bg: "bg-gray-100",        text: "text-gray-600",    dot: "bg-gray-400" },
  in_progress: { bg: "bg-blue-100",        text: "text-blue-700",    dot: "bg-blue-500" },
  cutting:     { bg: "bg-amber-100",       text: "text-amber-700",   dot: "bg-amber-500" },
  stitching:   { bg: "bg-[#1C2B4A]/10",    text: "text-[#1C2B4A]",   dot: "bg-[#1C2B4A]" },
  finishing:   { bg: "bg-[#C8963E]/15",    text: "text-[#C8963E]",   dot: "bg-[#C8963E]" },
  delivered:   { bg: "bg-green-100",       text: "text-green-700",   dot: "bg-green-500" },
};
const isOverdue = (o: Order) =>
  !!(o.promisedDeliveryDate && isPast(parseISO(o.promisedDeliveryDate)) && !["delivered","cancelled"].includes(o.status));
const isDueToday = (o: Order) =>
  !!(o.promisedDeliveryDate && isToday(parseISO(o.promisedDeliveryDate)));

// ── Fabric readiness (derived from stage) ───────────────────────────────────
function fabricChecklist(status: string, garmentType: string) {
  const stageIdx = STAGE_ORDER.indexOf(status);
  const needsLining = ["Blouse","Lehenga","Dress","Gown","Jacket"].includes(garmentType);
  const needsFallPico = ["Saree","Lehenga","Dupatta"].includes(garmentType);
  return [
    { label: "Fabric Received",           done: stageIdx >= 1 },
    { label: "Lining Received",           done: stageIdx >= 2, skip: !needsLining },
    { label: "Fall / Pico Required",      done: stageIdx >= 3, skip: !needsFallPico },
    { label: "Accessories / Embellishments", done: stageIdx >= 3 },
  ].filter(c => !c.skip);
}

// ── Stage pill ───────────────────────────────────────────────────────────────
function StagePill({ status }: { status: string }) {
  const s = STAGE_COLOR[status] ?? { bg: "bg-gray-100", text: "text-gray-600", dot: "bg-gray-400" };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${s.bg} ${s.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {STAGE_LABELS[status] ?? status}
    </span>
  );
}

// ── Avatar ───────────────────────────────────────────────────────────────────
function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  const initials = name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
  const colors = ["#1C2B4A","#C8963E","#2C6E49","#10B981","#F59E0B","#EF4444"];
  const bg = colors[name.charCodeAt(0) % colors.length];
  return (
    <div style={{ width: size, height: size, background: bg, borderRadius: 8 }}
      className="flex items-center justify-center shrink-0">
      <span className="text-white font-bold" style={{ fontSize: size * 0.35 }}>{initials}</span>
    </div>
  );
}

// ── Floor View Drawer ────────────────────────────────────────────────────────
function FloorView({ order, onClose }: { order: Order; onClose: () => void }) {
  const { data: measurements } = useListMeasurements(order.customerId);
  const match = measurements?.find(m => m.garmentType === order.garmentType) ?? measurements?.[0];
  const checklist = fabricChecklist(order.status, order.garmentType);
  const stageIdx = STAGE_ORDER.indexOf(order.status);

  const keyVals = match
    ? Object.entries(match.values)
        .filter(([, v]) => typeof v === "number" && v > 0)
        .slice(0, 8)
    : [];

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div className="flex-1 bg-black/30 backdrop-blur-sm" onClick={onClose} />
      {/* Panel */}
      <div className="w-[420px] bg-[#F8F6F3] h-full shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-[#1C2B4A] p-5 flex items-start justify-between">
          <div>
            <p className="text-[11px] text-white/50 font-mono">{order.orderNumber}</p>
            <p className="text-[18px] font-bold text-white mt-0.5">{order.garmentType}</p>
            <p className="text-[13px] text-white/70 mt-0.5">{order.customerName}</p>
            {order.customerPhone && (
              <p className="text-[11px] text-white/40 mt-0.5">{order.customerPhone}</p>
            )}
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 transition-colors">
            <X size={16} className="text-white" />
          </button>
        </div>

        {/* Stage progress */}
        <div className="bg-[#1C2B4A]/5 border-b border-black/5 px-5 py-3">
          <div className="flex items-center gap-0">
            {STAGE_ORDER.slice(0, 6).map((s, i) => {
              const done = i < stageIdx;
              const active = i === stageIdx;
              return (
                <React.Fragment key={s}>
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold border-2 transition-all ${
                    done ? "bg-green-500 border-green-500 text-white" :
                    active ? "bg-[#C8963E] border-[#C8963E] text-white" :
                    "bg-white border-gray-200 text-gray-400"
                  }`}>
                    {done ? "✓" : i + 1}
                  </div>
                  {i < 5 && <div className={`flex-1 h-0.5 ${i < stageIdx ? "bg-green-400" : "bg-gray-200"}`} />}
                </React.Fragment>
              );
            })}
          </div>
          <div className="flex justify-between mt-1">
            {STAGE_ORDER.slice(0, 6).map(s => (
              <span key={s} className="text-[8px] text-gray-400 font-medium" style={{ width: "14%", textAlign: "center" }}>
                {s === "in_progress" ? "In Prog." : STAGE_LABELS[s]}
              </span>
            ))}
          </div>
        </div>

        {/* Body — scrollable */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">

          {/* Due + priority */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white rounded-xl p-3 border border-gray-100">
              <p className="text-[10px] text-gray-400 font-semibold uppercase tracking-wide mb-1">Due Date</p>
              <p className={`text-[14px] font-bold ${isOverdue(order) ? "text-red-500" : "text-[#1C2B4A]"}`}>
                {order.promisedDeliveryDate
                  ? format(parseISO(order.promisedDeliveryDate), "d MMM yyyy")
                  : "Not set"}
              </p>
              {isOverdue(order) && <p className="text-[10px] text-red-400 mt-0.5">Overdue</p>}
              {isDueToday(order) && !isOverdue(order) && <p className="text-[10px] text-amber-500 mt-0.5">Due today</p>}
            </div>
            <div className="bg-white rounded-xl p-3 border border-gray-100">
              <p className="text-[10px] text-gray-400 font-semibold uppercase tracking-wide mb-1">Priority</p>
              <p className={`text-[14px] font-bold capitalize ${order.priority === "urgent" ? "text-red-500" : order.priority === "high" ? "text-amber-500" : "text-[#1C2B4A]"}`}>
                {order.priority}
              </p>
              {order.assignedStaffName && (
                <p className="text-[10px] text-gray-400 mt-0.5">→ {order.assignedStaffName}</p>
              )}
            </div>
          </div>

          {/* Measurements */}
          <div className="bg-white rounded-xl border border-gray-100 p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[12px] font-bold text-[#1C2B4A] flex items-center gap-1.5">
                <Ruler size={13} className="text-[#C8963E]" /> Measurements
              </p>
              {match && (
                <span className="text-[10px] text-gray-400 bg-gray-50 px-2 py-0.5 rounded-full">
                  {match.garmentType}
                </span>
              )}
            </div>
            {keyVals.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {keyVals.map(([key, val]) => (
                  <div key={key} className="flex items-center justify-between py-1.5 border-b border-gray-50 last:border-0">
                    <span className="text-[11px] text-gray-500 capitalize">{key.replace(/_/g, " ")}</span>
                    <span className="text-[13px] font-bold text-[#1C2B4A]">{val}"</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-4">
                <Ruler size={20} className="text-gray-200 mx-auto mb-1" />
                <p className="text-[11px] text-gray-400">No measurements recorded yet</p>
              </div>
            )}
            {match?.notes && (
              <p className="text-[11px] text-gray-500 mt-3 pt-3 border-t border-gray-100 italic">"{match.notes}"</p>
            )}
          </div>

          {/* Fabric readiness */}
          <div className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-[12px] font-bold text-[#1C2B4A] mb-3 flex items-center gap-1.5">
              <Package size={13} className="text-[#C8963E]" /> Fabric Readiness
            </p>
            <div className="space-y-2">
              {checklist.map(item => (
                <div key={item.label} className="flex items-center gap-2.5">
                  <div className={`w-4.5 h-4.5 rounded-full flex items-center justify-center shrink-0 ${item.done ? "bg-green-500" : "bg-amber-100"}`}>
                    {item.done
                      ? <CheckCircle2 size={14} className="text-white" />
                      : <AlertCircle size={12} className="text-amber-500" />}
                  </div>
                  <span className={`text-[12px] ${item.done ? "text-gray-700" : "text-amber-600 font-medium"}`}>
                    {item.label} {item.done ? "✓" : "⚠ Pending"}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Notes / description */}
          {(order.notes || order.description) && (
            <div className="bg-white rounded-xl border border-gray-100 p-4">
              <p className="text-[12px] font-bold text-[#1C2B4A] mb-2 flex items-center gap-1.5">
                <ClipboardCheck size={13} className="text-[#C8963E]" /> Notes
              </p>
              {order.description && (
                <p className="text-[12px] text-gray-600 mb-1">{order.description}</p>
              )}
              {order.notes && (
                <p className="text-[11px] text-gray-500 italic">"{order.notes}"</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Stage Logger Drawer ───────────────────────────────────────────────────────
function StageLogger({ order, staff, onClose }: { order: Order; staff: StaffMember[]; onClose: () => void }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const isOwner = user?.role === "owner";
  const [now, setNow] = useState(new Date());
  const [copied, setCopied] = useState(false);
  const [showPrintTag, setShowPrintTag] = useState(false);

  const { data: stages = [], isLoading } = useGetOrderStages(order.id);
  const { mutate: updateStage } = useUpdateOrderStage();

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["getOrderStages"] });
    qc.invalidateQueries({ queryKey: ["getOrdersKanban"] });
  };

  const handleStart = (stageName: string) => {
    updateStage({ id: order.id, data: { stageName, startedAt: new Date().toISOString() } }, { onSuccess: invalidate });
  };
  const handleDone = (stageName: string) => {
    updateStage({ id: order.id, data: { stageName, completedAt: new Date().toISOString() } }, { onSuccess: invalidate });
  };

  const copyLink = () => {
    const url = `${window.location.origin}/track/${order.orderNumber}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const elapsed = (startedAt: string | null | undefined, completedAt: string | null | undefined): string => {
    if (!startedAt) return "";
    const start = new Date(startedAt);
    const end = completedAt ? new Date(completedAt) : now;
    const ms = end.getTime() - start.getTime();
    if (ms < 0) return "0m";
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  const stageCost = (stage: ProductionStage): number => {
    if (!stage.startedAt) return 0;
    const member = stage.assignedStaffId ? staff.find(s => s.id === stage.assignedStaffId) : null;
    const rate = member?.hourlyRate ?? 0;
    if (!rate) return 0;
    const end = stage.completedAt ? new Date(stage.completedAt) : now;
    return ((end.getTime() - new Date(stage.startedAt!).getTime()) / 3600000) * rate;
  };

  const totalCost = stages.reduce((sum, s) => sum + stageCost(s), 0);
  const fmtTime = (iso: string | null | undefined) => iso ? format(new Date(iso), "h:mm a") : "";

  const STAGE_DOT: Record<string, string> = {
    completed: "bg-green-500",
    in_progress: "bg-[#C8963E]",
    pending: "bg-gray-200",
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/30 backdrop-blur-sm" onClick={onClose} />
      <div className="w-[440px] bg-[#F8F6F3] h-full shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-[#1C2B4A] p-5 shrink-0">
          <div className="flex items-start justify-between mb-3">
            <div>
              <p className="text-[11px] text-white/50 font-mono">{order.orderNumber}</p>
              <p className="text-[18px] font-bold text-white mt-0.5">{order.garmentType}</p>
              <p className="text-[13px] text-white/70">{order.customerName}</p>
            </div>
            <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 transition-colors">
              <X size={16} className="text-white" />
            </button>
          </div>
          <div className="flex gap-2">
            <button
              onClick={copyLink}
              className="flex items-center gap-2 flex-1 px-3 py-2 bg-white/10 hover:bg-white/20 rounded-xl text-[12px] text-white/80 font-medium transition-colors"
            >
              {copied
                ? <><CheckCircle2 size={13} className="text-green-400" /> Copied!</>
                : <><Share2 size={13} /> Tracking link</>}
            </button>
            <button
              onClick={() => setShowPrintTag(true)}
              className="flex items-center gap-2 px-3 py-2 bg-white/10 hover:bg-white/20 rounded-xl text-[12px] text-white/80 font-medium transition-colors"
            >
              <Printer size={13} /> Print Tag
            </button>
          </div>
        </div>

        {/* Stage list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <p className="text-[11px] font-black text-gray-400 uppercase tracking-widest px-1">Production Stages</p>

          {isLoading && (
            <div className="flex items-center justify-center py-10">
              <div className="w-6 h-6 border-2 border-[#C8963E] border-t-transparent rounded-full animate-spin" />
            </div>
          )}

          {stages.map(stage => {
            const isActive = stage.status === "in_progress";
            const isDone = stage.status === "completed";
            const isPendingStage = stage.status === "pending";
            const dur = elapsed(stage.startedAt, stage.completedAt);
            const cost = stageCost(stage);

            return (
              <div
                key={stage.id}
                className={`bg-white rounded-xl border p-4 transition-all ${
                  isActive ? "border-[#C8963E]/40 shadow-sm" : isDone ? "border-green-100" : "border-gray-100 opacity-70"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${STAGE_DOT[stage.status] ?? "bg-gray-200"} ${isActive ? "animate-pulse" : ""}`} />
                    <span className="text-[13px] font-bold text-[#1C2B4A]">{stage.stageName}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isPendingStage && (
                      <button
                        onClick={() => handleStart(stage.stageName)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1C2B4A] text-white rounded-lg text-[11px] font-bold hover:bg-[#243659] transition-colors"
                      >
                        <Play size={10} fill="currentColor" /> Start
                      </button>
                    )}
                    {isActive && (
                      <button
                        onClick={() => handleDone(stage.stageName)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-green-500 text-white rounded-lg text-[11px] font-bold hover:bg-green-600 transition-colors"
                      >
                        <Square size={10} fill="currentColor" /> Done
                      </button>
                    )}
                    {isDone && (
                      <span className="flex items-center gap-1 text-[11px] text-green-600 font-semibold">
                        <CheckCircle2 size={12} /> Done
                      </span>
                    )}
                  </div>
                </div>

                {/* Time + cost info */}
                {stage.startedAt && (
                  <div className="mt-2.5 pt-2.5 border-t border-gray-50 space-y-1">
                    <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-gray-500">
                      <span><span className="text-gray-400">Started</span> {fmtTime(stage.startedAt)}</span>
                      {stage.completedAt && <span><span className="text-gray-400">Done</span> {fmtTime(stage.completedAt)}</span>}
                    </div>
                    <div className="flex items-center gap-3 mt-1">
                      <span className={`flex items-center gap-1 text-[12px] font-bold ${isActive ? "text-[#C8963E]" : "text-gray-600"}`}>
                        <Timer size={11} /> {dur}
                      </span>
                      {isOwner && cost > 0 && (
                        <span className="text-[12px] font-bold text-[#C8963E]">
                          ≈ ₹{Math.round(cost)}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {!isLoading && stages.length === 0 && (
            <div className="text-center py-8">
              <p className="text-[12px] text-gray-400">No production stages recorded yet</p>
            </div>
          )}
        </div>

        {/* Footer: cost summary — owners only */}
        {isOwner && totalCost > 0 && (
          <div className="border-t border-gray-200 bg-white p-4 shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-gray-500 font-medium">Actual Production Cost So Far</span>
              <span className="text-[18px] font-black text-[#1C2B4A]">₹{Math.round(totalCost)}</span>
            </div>
            <p className="text-[10px] text-gray-400 mt-0.5">Logged time × hourly rates</p>
          </div>
        )}
      </div>

      {showPrintTag && (
        <PrintTag order={order} onClose={() => setShowPrintTag(false)} />
      )}
    </div>
  );
}

// ── Stat card ────────────────────────────────────────────────────────────────
function StatCard({ icon, label, count, color }: { icon: React.ReactNode; label: string; count: number; color: string }) {
  return (
    <div className={`flex items-center gap-3 bg-white rounded-xl border p-4 ${color}`}>
      <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-current/10">
        {icon}
      </div>
      <div>
        <p className="text-[22px] font-black leading-none">{count}</p>
        <p className="text-[11px] font-medium opacity-70 mt-0.5">{label}</p>
      </div>
    </div>
  );
}

// ── Order card (active queue) ─────────────────────────────────────────────────
function ActiveOrderCard({ order, onFloor, onAdvance, onLog }: {
  order: Order;
  onFloor: () => void;
  onAdvance: () => void;
  onLog: () => void;
}) {
  const overdue = isOverdue(order);
  const dueToday = isDueToday(order);
  const nextStage = NEXT_STAGE[order.status];

  return (
    <div className={`bg-white rounded-xl border p-4 flex items-center gap-3 hover:shadow-sm transition-shadow ${overdue ? "border-red-200" : "border-gray-100"}`}>
      <Avatar name={order.customerName} size={40} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <p className="text-[13px] font-bold text-[#1C2B4A] truncate">{order.garmentType}</p>
          {order.priority === "urgent" && <Flame size={11} className="text-red-500 shrink-0" />}
          {order.priority === "high" && <Star size={11} className="text-amber-500 shrink-0" />}
        </div>
        <p className="text-[11px] text-gray-500 truncate">{order.customerName}</p>
        <div className="flex items-center gap-2 mt-1.5">
          <StagePill status={order.status} />
          {order.promisedDeliveryDate && (
            <span className={`text-[10px] font-semibold ${overdue ? "text-red-500" : dueToday ? "text-amber-500" : "text-gray-400"}`}>
              {overdue ? "OVERDUE" : dueToday ? "DUE TODAY" : format(parseISO(order.promisedDeliveryDate), "d MMM")}
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-1.5 shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            onClick={onFloor}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-[#1C2B4A]/5 text-[#1C2B4A] rounded-lg text-[11px] font-semibold hover:bg-[#1C2B4A]/10 transition-colors"
          >
            <Eye size={11} /> Floor
          </button>
          <button
            onClick={onLog}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-[#C8963E]/10 text-[#C8963E] rounded-lg text-[11px] font-semibold hover:bg-[#C8963E]/20 transition-colors"
          >
            <Timer size={11} /> Work Log
          </button>
        </div>
        {nextStage && (
          <button
            onClick={onAdvance}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-[#C8963E]/10 text-[#C8963E] rounded-lg text-[11px] font-semibold hover:bg-[#C8963E]/20 transition-colors w-full justify-center"
          >
            <ArrowRight size={11} /> {STAGE_LABELS[nextStage]}
          </button>
        )}
      </div>
    </div>
  );
}

// ── Main page ────────────────────────────────────────────────────────────────
export default function TailorPage() {
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  const [floorOrder, setFloorOrder] = useState<Order | null>(null);
  const [stageLogOrder, setStageLogOrder] = useState<Order | null>(null);
  const [approved, setApproved] = useState<Set<number>>(new Set());

  // ── Scan state ──
  const [scanValue, setScanValue] = useState("");
  const [scannedOrder, setScannedOrder] = useState<Order | null>(null);
  const [scanError, setScanError] = useState(false);
  const scanInputRef = useRef<HTMLInputElement>(null);

  const { data: kanban, isLoading } = useGetOrdersKanban();
  const { data: staff } = useListStaff();

  const allOrders = (kanban?.columns ?? []).flatMap(c => c.orders);

  // ── Scan handler ──
  const handleScan = (raw: string) => {
    const q = raw.trim().toUpperCase();
    if (!q) return;
    const found = allOrders.find(o => o.orderNumber?.toUpperCase() === q);
    if (found) {
      setScannedOrder(found);
      setScanError(false);
    } else {
      setScannedOrder(null);
      setScanError(true);
    }
  };

  const handleScanKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleScan(scanValue);
    }
  };

  const clearScan = () => {
    setScanValue("");
    setScannedOrder(null);
    setScanError(false);
    setTimeout(() => scanInputRef.current?.focus(), 50);
  };
  const today = new Date(); today.setHours(0, 0, 0, 0);

  // Priority strip counts
  const overdueCount  = allOrders.filter(isOverdue).length;
  const dueTodayCount = allOrders.filter(o => !isOverdue(o) && isDueToday(o)).length;
  const qcCount       = allOrders.filter(o => o.status === "finishing").length;
  const alterationCount = allOrders.filter(o => o.garmentType.toLowerCase().includes("alteration")).length;

  // Active queue: cutting + stitching (not delivered/cancelled)
  const activeStatuses = ["in_progress", "cutting", "stitching"];
  const activeOrders = allOrders.filter(o => activeStatuses.includes(o.status));
  const byStage: Record<string, Order[]> = {};
  activeStatuses.forEach(s => { byStage[s] = activeOrders.filter(o => o.status === s); });

  // Trials today: orders due today in finishing or stitching
  const trialsToday = allOrders.filter(o =>
    isDueToday(o) && ["stitching","finishing","in_progress"].includes(o.status)
  );

  // Ready for QC
  const qcOrders = allOrders.filter(o => o.status === "finishing");

  // Measurements to review: customers with pending/in_progress orders
  const reviewCustomerIds = [...new Set(
    allOrders
      .filter(o => ["pending","in_progress"].includes(o.status))
      .map(o => o.customerId)
  )].slice(0, 5);

  const measurementResults = useQueries({
    queries: reviewCustomerIds.map(id => getListMeasurementsQueryOptions(id)),
  });

  // Build measurement review list: (customer, garment, measurements)
  const reviewItems: { order: Order; measurement: Measurement }[] = [];
  reviewCustomerIds.forEach((cId, i) => {
    const mList = measurementResults[i].data ?? [];
    const cOrders = allOrders.filter(o => o.customerId === cId && ["pending","in_progress"].includes(o.status));
    cOrders.forEach(o => {
      const m = mList.find(m2 => m2.garmentType === o.garmentType) ?? mList[0];
      if (m && !approved.has(m.id)) reviewItems.push({ order: o, measurement: m });
    });
  });

  // Advance order status
  const { mutate: advanceStatus } = useUpdateOrderStatus();
  const handleAdvance = (order: Order) => {
    const next = NEXT_STAGE[order.status];
    if (!next) return;
    advanceStatus(
      { id: order.id, data: { status: next } as Parameters<typeof advanceStatus>[0]["data"] },
      { onSuccess: () => qc.invalidateQueries({ queryKey: ["getOrdersKanban"] }) }
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-[#C8963E] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-6 p-6 max-w-[1400px] mx-auto">
        {/* Page header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[22px] font-black text-[#1C2B4A]">My Jobs</h1>
            <p className="text-[13px] text-gray-400 mt-0.5">{format(new Date(), "EEEE, d MMMM yyyy")}</p>
          </div>
          <button
            onClick={() => activeOrders[0] && setFloorOrder(activeOrders[0])}
            disabled={activeOrders.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-[#1C2B4A] text-white rounded-xl text-[13px] font-bold hover:bg-[#243659] transition-colors disabled:opacity-40"
          >
            <Eye size={15} /> Floor View
          </button>
        </div>

        {/* ── Scan to Start Job ── */}
        <div
          className="rounded-2xl overflow-hidden shadow-md"
          style={{ background: "linear-gradient(135deg, #1C2B4A 0%, #2C4170 100%)" }}
        >
          <div className="flex flex-col md:flex-row items-stretch gap-0">

            {/* Left: icon + label */}
            <div className="flex items-center gap-4 px-6 py-5 shrink-0">
              <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center shrink-0">
                <ScanLine size={24} className="text-[#C8963E]" />
              </div>
              <div>
                <p className="text-white font-black text-[15px] leading-tight">Scan to Start Job</p>
                <p className="text-white/50 text-[12px] mt-0.5">Scan tag or type order number</p>
              </div>
            </div>

            {/* Right: input + result */}
            <div className="flex-1 px-5 py-4 flex flex-col gap-3 border-t md:border-t-0 md:border-l border-white/10">

              {/* Input row */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/30 pointer-events-none" />
                  <input
                    ref={scanInputRef}
                    autoFocus
                    value={scanValue}
                    onChange={e => { setScanValue(e.target.value); setScanError(false); setScannedOrder(null); }}
                    onKeyDown={handleScanKey}
                    placeholder="e.g. SF-0042 — scan barcode or type, then press Enter"
                    className="w-full bg-white/10 text-white placeholder-white/30 text-[13px] font-mono pl-9 pr-4 py-2.5 rounded-xl border border-white/15 outline-none focus:border-[#C8963E]/60 focus:bg-white/15 transition-all"
                  />
                </div>
                <button
                  onClick={() => handleScan(scanValue)}
                  className="px-4 py-2.5 bg-[#C8963E] hover:bg-[#b07e30] text-white text-[13px] font-bold rounded-xl transition-colors shrink-0"
                >
                  Find
                </button>
                {(scanValue || scannedOrder || scanError) && (
                  <button
                    onClick={clearScan}
                    className="p-2.5 bg-white/10 hover:bg-white/20 text-white/60 rounded-xl transition-colors shrink-0"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Result */}
              {scannedOrder && (
                <div className="flex items-center gap-3 bg-white/10 rounded-xl px-4 py-3 border border-green-400/30">
                  <CheckCircle2 size={18} className="text-green-400 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-bold text-[13px] truncate">
                      {scannedOrder.garmentType} — {scannedOrder.customerName}
                    </p>
                    <p className="text-white/50 text-[11px] font-mono">{scannedOrder.orderNumber}</p>
                  </div>
                  <StagePill status={scannedOrder.status} />
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => { setStageLogOrder(scannedOrder); clearScan(); }}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-[#C8963E] hover:bg-[#b07e30] text-white rounded-lg text-[12px] font-bold transition-colors"
                    >
                      <Play size={11} fill="currentColor" /> Start Work
                    </button>
                    <button
                      onClick={() => { setFloorOrder(scannedOrder); clearScan(); }}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-[12px] font-semibold transition-colors"
                    >
                      <Eye size={11} /> Details
                    </button>
                  </div>
                </div>
              )}

              {scanError && (
                <div className="flex items-center gap-2.5 bg-red-500/15 border border-red-400/30 rounded-xl px-4 py-3">
                  <AlertCircle size={15} className="text-red-400 shrink-0" />
                  <p className="text-[13px] text-red-300">
                    No order found for <span className="font-mono font-bold">"{scanValue}"</span> — check the tag and try again.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Priority strip */}
        <div className="grid grid-cols-3 gap-4">
          <StatCard
            icon={<Flame size={18} className="text-red-500" />}
            label="Overdue Orders"
            count={overdueCount}
            color={overdueCount > 0 ? "border-red-200 text-red-500" : "border-gray-100 text-gray-400"}
          />
          <StatCard
            icon={<Calendar size={18} className="text-amber-500" />}
            label="Due Today"
            count={dueTodayCount}
            color={dueTodayCount > 0 ? "border-amber-200 text-amber-500" : "border-gray-100 text-gray-400"}
          />
          <StatCard
            icon={<ClipboardCheck size={18} className="text-[#C8963E]" />}
            label="Awaiting QC"
            count={qcCount}
            color={qcCount > 0 ? "border-[#C8963E]/30 text-[#C8963E]" : "border-gray-100 text-gray-400"}
          />
        </div>

        {/* Main two-col layout */}
        <div className="grid grid-cols-[1fr_320px] gap-6">

          {/* ── LEFT: Active queue + Measurements ── */}
          <div className="flex flex-col gap-6">

            {/* Active Queue */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Scissors size={15} className="text-[#1C2B4A]" />
                <h2 className="text-[13px] font-black text-[#1C2B4A] uppercase tracking-wider">My Active Queue</h2>
                <span className="ml-auto text-[11px] text-gray-400">{activeOrders.length} orders</span>
              </div>
              {activeOrders.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 p-8 text-center">
                  <CheckCircle2 size={28} className="text-green-400 mx-auto mb-2" />
                  <p className="text-[13px] font-semibold text-gray-500">Queue is clear</p>
                </div>
              ) : (
                <div className="space-y-5">
                  {activeStatuses.filter(s => byStage[s]?.length > 0).map(status => (
                    <div key={status}>
                      <div className="flex items-center gap-2 mb-2">
                        <span className={`w-2 h-2 rounded-full ${STAGE_COLOR[status]?.dot}`} />
                        <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">{STAGE_LABELS[status]}</p>
                        <span className="text-[10px] text-gray-300">{byStage[status].length}</span>
                      </div>
                      <div className="space-y-2">
                        {byStage[status].map(order => (
                          <ActiveOrderCard
                            key={order.id}
                            order={order}
                            onFloor={() => setFloorOrder(order)}
                            onAdvance={() => handleAdvance(order)}
                            onLog={() => setStageLogOrder(order)}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Measurements to Review */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Ruler size={15} className="text-[#1C2B4A]" />
                <h2 className="text-[13px] font-black text-[#1C2B4A] uppercase tracking-wider">Measurements to Review</h2>
                {reviewItems.length > 0 && (
                  <span className="ml-auto bg-amber-100 text-amber-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                    {reviewItems.length} pending
                  </span>
                )}
              </div>
              {reviewItems.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 p-6 text-center">
                  <CheckCircle2 size={24} className="text-green-400 mx-auto mb-1.5" />
                  <p className="text-[12px] font-semibold text-gray-500">All measurements reviewed</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {reviewItems.slice(0, 5).map(({ order, measurement }) => {
                    const topVals = Object.entries(measurement.values)
                      .filter(([, v]) => typeof v === "number" && (v as number) > 0)
                      .slice(0, 4);
                    return (
                      <div key={`${order.id}-${measurement.id}`} className="bg-white rounded-xl border border-amber-100 p-4">
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={order.customerName} size={36} />
                            <div>
                              <p className="text-[13px] font-bold text-[#1C2B4A]">{order.customerName}</p>
                              <p className="text-[11px] text-gray-400">{measurement.garmentType}</p>
                            </div>
                          </div>
                          <button
                            onClick={() => setApproved(s => new Set([...s, measurement.id]))}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-green-500 text-white rounded-lg text-[11px] font-bold hover:bg-green-600 transition-colors shrink-0"
                          >
                            <CheckCircle2 size={11} /> Looks Good
                          </button>
                        </div>
                        <div className="grid grid-cols-4 gap-2">
                          {topVals.map(([key, val]) => (
                            <div key={key} className="bg-[#F8F6F3] rounded-lg p-2 text-center">
                              <p className="text-[13px] font-black text-[#1C2B4A]">{val as number}"</p>
                              <p className="text-[9px] text-gray-400 capitalize mt-0.5">{key.replace(/_/g," ")}</p>
                            </div>
                          ))}
                        </div>
                        {measurement.notes && (
                          <p className="text-[10px] text-gray-400 italic mt-2.5 pt-2.5 border-t border-gray-50">"{measurement.notes}"</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* ── RIGHT: Trials + Alteration + Team + QC ── */}
          <div className="flex flex-col gap-4">

            {/* Trials Today */}
            <div className="bg-white rounded-xl border border-gray-100 p-4">
              <div className="flex items-center gap-2 mb-3">
                <Clock size={14} className="text-[#1C2B4A]" />
                <h3 className="text-[12px] font-black text-[#1C2B4A] uppercase tracking-wider">Trials Today</h3>
              </div>
              {trialsToday.length === 0 ? (
                <p className="text-[11px] text-gray-400 text-center py-2">No trials scheduled</p>
              ) : (
                <div className="space-y-2">
                  {trialsToday.map(o => (
                    <div key={o.id} className="flex items-center gap-2.5 py-2 border-b border-gray-50 last:border-0">
                      <Avatar name={o.customerName} size={28} />
                      <div className="flex-1 min-w-0">
                        <p className="text-[12px] font-semibold text-[#1C2B4A] truncate">{o.customerName}</p>
                        <p className="text-[10px] text-gray-400 truncate">{o.garmentType}</p>
                      </div>
                      <StagePill status={o.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Alteration Queue */}
            <div className="bg-white rounded-xl border border-gray-100 p-4">
              <div className="flex items-center gap-2 mb-3">
                <Layers size={14} className="text-[#1C2B4A]" />
                <h3 className="text-[12px] font-black text-[#1C2B4A] uppercase tracking-wider">Alteration Queue</h3>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-red-50 rounded-xl p-3 text-center">
                  <p className="text-[22px] font-black text-red-500">
                    {allOrders.filter(o => o.garmentType.toLowerCase().includes("alteration") && o.priority === "urgent").length}
                  </p>
                  <p className="text-[10px] text-red-400 font-semibold mt-0.5">Urgent</p>
                </div>
                <div className="bg-gray-50 rounded-xl p-3 text-center">
                  <p className="text-[22px] font-black text-gray-600">{alterationCount}</p>
                  <p className="text-[10px] text-gray-400 font-semibold mt-0.5">Total</p>
                </div>
              </div>
              {alterationCount === 0 && (
                <p className="text-[11px] text-gray-400 text-center mt-3">No alterations pending</p>
              )}
            </div>

            {/* Team Workload */}
            <div className="bg-white rounded-xl border border-gray-100 p-4">
              <div className="flex items-center gap-2 mb-3">
                <Scissors size={14} className="text-[#1C2B4A]" />
                <h3 className="text-[12px] font-black text-[#1C2B4A] uppercase tracking-wider">Team Workload</h3>
              </div>
              {!staff || staff.length === 0 ? (
                <p className="text-[11px] text-gray-400 text-center py-2">No staff data</p>
              ) : (
                <div className="space-y-3">
                  {(staff as StaffMember[])
                    .filter(s => s.isActive)
                    .sort((a, b) => (b.assignedOrdersCount ?? 0) - (a.assignedOrdersCount ?? 0))
                    .slice(0, 6)
                    .map(s => {
                      const count = s.assignedOrdersCount ?? 0;
                      const max = Math.max(...(staff as StaffMember[]).map(x => x.assignedOrdersCount ?? 0), 1);
                      const pct = Math.round((count / max) * 100);
                      return (
                        <div key={s.id}>
                          <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-2">
                              <Avatar name={s.name} size={22} />
                              <span className="text-[12px] font-semibold text-[#1C2B4A]">{s.name.split(" ")[0]}</span>
                            </div>
                            <span className="text-[11px] text-gray-400 font-mono">{count} orders</span>
                          </div>
                          <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${pct > 70 ? "bg-red-400" : pct > 40 ? "bg-amber-400" : "bg-green-400"}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            {/* Ready for QC */}
            <div className="bg-white rounded-xl border border-[#C8963E]/20 p-4">
              <div className="flex items-center gap-2 mb-3">
                <ClipboardCheck size={14} className="text-[#C8963E]" />
                <h3 className="text-[12px] font-black text-[#1C2B4A] uppercase tracking-wider">Ready for QC</h3>
                {qcOrders.length > 0 && (
                  <span className="ml-auto bg-[#C8963E]/10 text-[#C8963E] text-[10px] font-bold px-2 py-0.5 rounded-full">
                    {qcOrders.length}
                  </span>
                )}
              </div>
              {qcOrders.length === 0 ? (
                <div className="text-center py-3">
                  <ZapOff size={20} className="text-gray-200 mx-auto mb-1.5" />
                  <p className="text-[11px] text-gray-400">Nothing in finishing yet</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {qcOrders.map(o => (
                    <div key={o.id}
                      className="flex items-center gap-2.5 py-2.5 px-3 bg-[#F8F6F3] rounded-xl cursor-pointer hover:bg-[#C8963E]/5 transition-colors"
                      onClick={() => setFloorOrder(o)}
                    >
                      <Avatar name={o.customerName} size={30} />
                      <div className="flex-1 min-w-0">
                        <p className="text-[12px] font-bold text-[#1C2B4A] truncate">{o.garmentType}</p>
                        <p className="text-[10px] text-gray-400 truncate">{o.customerName}</p>
                      </div>
                      <ChevronRight size={13} className="text-gray-300 shrink-0" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Floor View Drawer */}
      {floorOrder && <FloorView order={floorOrder} onClose={() => setFloorOrder(null)} />}

      {/* Stage Logger Drawer */}
      {stageLogOrder && (
        <StageLogger
          order={stageLogOrder}
          staff={(staff as StaffMember[]) ?? []}
          onClose={() => setStageLogOrder(null)}
        />
      )}
    </>
  );
}
