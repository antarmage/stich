import React, { useEffect, useState } from "react";
import { useRoute } from "wouter";
import { format, parseISO } from "date-fns";
import { CheckCircle2, Clock, Package, Scissors, AlertTriangle } from "lucide-react";

interface TrackStage {
  id: number;
  stageName: string;
  status: string;
  startedAt: string | null;
  completedAt: string | null;
  plannedEndDate: string | null;
}

interface TrackData {
  orderNumber: string;
  customerName: string;
  garmentType: string;
  status: string;
  progressPercent: number;
  promisedDeliveryDate: string | null;
  estimatedCompletionDate: string | null;
  stages: TrackStage[];
  riskLevel: "low" | "medium" | "high";
}

const STATUS_LABELS: Record<string, string> = {
  pending: "Order Received",
  in_progress: "In Production",
  cutting: "Cutting",
  stitching: "Stitching",
  finishing: "Final Finishing",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const STAGE_ICON: Record<string, React.ReactNode> = {
  Cutting: <Scissors size={14} />,
  Stitching: <Scissors size={14} />,
  Finishing: <CheckCircle2 size={14} />,
  Delivery: <Package size={14} />,
};

function fmtTime(iso: string | null | undefined): string {
  if (!iso) return "";
  try { return format(new Date(iso), "d MMM, h:mm a"); } catch { return ""; }
}

function fmtDate(s: string | null | undefined): string {
  if (!s) return "";
  try { return format(parseISO(s), "d MMMM yyyy"); } catch { return ""; }
}

function elapsed(startedAt: string | null, completedAt: string | null): string {
  if (!startedAt) return "";
  const ms = (completedAt ? new Date(completedAt) : new Date()).getTime() - new Date(startedAt).getTime();
  if (ms < 0) return "";
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function TrackPage() {
  const [, params] = useRoute("/track/:orderNumber");
  const orderNumber = params?.orderNumber ?? "";

  const [data, setData] = useState<TrackData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderNumber) return;
    setLoading(true);
    fetch(`/api/track/${orderNumber}`)
      .then(r => r.ok ? r.json() : Promise.reject("Order not found"))
      .then((d: TrackData) => { setData(d); setLoading(false); })
      .catch(e => { setError(String(e)); setLoading(false); });
  }, [orderNumber]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F6F3] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#C8963E] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#F8F6F3] flex items-center justify-center p-6">
        <div className="text-center">
          <AlertTriangle size={40} className="text-amber-400 mx-auto mb-3" />
          <h1 className="text-[18px] font-bold text-[#1C2B4A]">Order not found</h1>
          <p className="text-[13px] text-gray-400 mt-1">Check the order number and try again.</p>
        </div>
      </div>
    );
  }

  const completedStages = data.stages.filter(s => s.status === "completed");
  const activeStage = data.stages.find(s => s.status === "in_progress");
  const isDelivered = data.status === "delivered";

  return (
    <div className="min-h-screen bg-[#F8F6F3]">
      {/* Header */}
      <div className="bg-[#1C2B4A] px-6 pt-10 pb-8">
        <div className="max-w-lg mx-auto">
          <div className="flex items-center gap-2 mb-1">
            <Scissors size={16} className="text-[#C8963E]" />
            <span className="text-[12px] text-white/50 font-bold tracking-widest uppercase">StitchFlow</span>
          </div>
          <h1 className="text-[26px] font-black text-white mt-1">{data.garmentType}</h1>
          <p className="text-[14px] text-white/60 mt-0.5">for {data.customerName}</p>
          <p className="text-[11px] font-mono text-white/30 mt-2">{data.orderNumber}</p>

          {/* Progress bar */}
          <div className="mt-5">
            <div className="flex items-center justify-between mb-2">
              <span className={`text-[12px] font-bold ${isDelivered ? "text-green-400" : "text-[#C8963E]"}`}>
                {STATUS_LABELS[data.status] ?? data.status}
              </span>
              <span className="text-[12px] text-white/50 font-mono">{data.progressPercent}%</span>
            </div>
            <div className="h-2 bg-white/10 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${isDelivered ? "bg-green-400" : "bg-[#C8963E]"}`}
                style={{ width: `${data.progressPercent}%` }}
              />
            </div>
          </div>

          {/* Delivery date */}
          {data.promisedDeliveryDate && (
            <div className="mt-4 flex items-center gap-2">
              <Clock size={13} className="text-white/40" />
              <span className="text-[12px] text-white/50">
                Promised delivery: <span className="text-white/80 font-semibold">{fmtDate(data.promisedDeliveryDate)}</span>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Active stage banner */}
      {activeStage && (
        <div className="bg-[#C8963E] px-6 py-3">
          <div className="max-w-lg mx-auto flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
            <span className="text-[13px] font-bold text-white">
              Currently in progress: {activeStage.stageName}
            </span>
            {activeStage.startedAt && (
              <span className="ml-auto text-[11px] text-white/70">
                {elapsed(activeStage.startedAt, null)} elapsed
              </span>
            )}
          </div>
        </div>
      )}

      {/* Stage timeline */}
      <div className="max-w-lg mx-auto px-6 py-6 space-y-3">
        <h2 className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Production Timeline</h2>

        {data.stages.map((stage, idx) => {
          const isDone = stage.status === "completed";
          const isActive = stage.status === "in_progress";
          const isPending = stage.status === "pending";

          return (
            <div key={stage.id} className={`relative bg-white rounded-xl border p-4 ${
              isActive ? "border-[#C8963E]/40 shadow-sm" : isDone ? "border-green-100" : "border-gray-100 opacity-60"
            }`}>
              <div className="flex items-start gap-3">
                {/* Status indicator */}
                <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                  isDone ? "bg-green-500" : isActive ? "bg-[#C8963E]" : "bg-gray-100"
                }`}>
                  {isDone
                    ? <CheckCircle2 size={14} className="text-white" />
                    : isActive
                    ? <div className="w-3 h-3 rounded-full bg-white animate-pulse" />
                    : <span className="text-[10px] font-bold text-gray-400">{idx + 1}</span>}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-[13px] font-bold ${isDone || isActive ? "text-[#1C2B4A]" : "text-gray-400"}`}>
                      {stage.stageName}
                    </p>
                    {isDone && (
                      <span className="text-[10px] text-green-600 font-bold bg-green-50 px-2 py-0.5 rounded-full shrink-0">
                        Completed
                      </span>
                    )}
                    {isActive && (
                      <span className="text-[10px] text-[#C8963E] font-bold bg-[#C8963E]/10 px-2 py-0.5 rounded-full shrink-0 animate-pulse">
                        In Progress
                      </span>
                    )}
                  </div>

                  {/* Timestamps */}
                  {stage.startedAt && (
                    <div className="mt-1.5 space-y-0.5">
                      <p className="text-[11px] text-gray-400">
                        Started: <span className="text-gray-600">{fmtTime(stage.startedAt)}</span>
                      </p>
                      {stage.completedAt && (
                        <p className="text-[11px] text-gray-400">
                          Completed: <span className="text-gray-600">{fmtTime(stage.completedAt)}</span>
                          {" · "}
                          <span className="text-gray-500 font-medium">{elapsed(stage.startedAt, stage.completedAt)}</span>
                        </p>
                      )}
                      {!stage.completedAt && isActive && (
                        <p className="text-[11px] text-[#C8963E] font-medium">
                          Underway · {elapsed(stage.startedAt, null)} elapsed
                        </p>
                      )}
                    </div>
                  )}

                  {isPending && stage.plannedEndDate && (
                    <p className="text-[11px] text-gray-400 mt-1">
                      Expected by {fmtDate(stage.plannedEndDate)}
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="max-w-lg mx-auto px-6 pb-10">
        <div className="bg-white rounded-xl border border-gray-100 p-4 text-center">
          <p className="text-[12px] text-gray-400">
            {completedStages.length} of {data.stages.length} stages completed
          </p>
          {data.estimatedCompletionDate && !isDelivered && (
            <p className="text-[12px] text-[#1C2B4A] font-semibold mt-1">
              Estimated ready: {fmtDate(data.estimatedCompletionDate)}
            </p>
          )}
          {isDelivered && (
            <p className="text-[13px] text-green-600 font-bold mt-1">
              ✓ Your garment has been delivered!
            </p>
          )}
        </div>
        <p className="text-[10px] text-gray-400 text-center mt-4">Powered by StitchFlow</p>
      </div>
    </div>
  );
}
