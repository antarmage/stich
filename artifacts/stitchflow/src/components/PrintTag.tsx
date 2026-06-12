import React, { useRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import { format, parseISO } from "date-fns";
import { X, Printer } from "lucide-react";

interface PrintTagOrder {
  orderNumber: string;
  customerName: string;
  customerPhone?: string | null;
  garmentType: string;
  promisedDeliveryDate?: string | null;
  status?: string;
  priority?: string;
  assignedStaffName?: string | null;
}

interface PrintTagProps {
  order: PrintTagOrder;
  onClose: () => void;
}

function fmtDate(s: string | null | undefined) {
  if (!s) return "—";
  try { return format(parseISO(s), "d MMM yyyy"); } catch { return s; }
}

export function PrintTag({ order, onClose }: PrintTagProps) {
  const tagRef = useRef<HTMLDivElement>(null);
  const trackingUrl = `${window.location.origin}/track/${order.orderNumber}`;

  const handlePrint = () => {
    const win = window.open("", "_blank", "width=420,height=600");
    if (!win) return;
    const svgEl = tagRef.current?.querySelector("svg");
    const svgHtml = svgEl ? svgEl.outerHTML : "";
    win.document.write(`<!DOCTYPE html><html><head><title>Order Tag – ${order.orderNumber}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
  body{background:#fff;display:flex;justify-content:center;padding:16px}
  .tag{width:340px;border:2px solid #1C2B4A;border-radius:12px;overflow:hidden}
  .header{background:#1C2B4A;padding:12px 16px;display:flex;justify-content:space-between;align-items:center}
  .brand{color:#C8963E;font-size:13px;font-weight:900;letter-spacing:1px;text-transform:uppercase}
  .order-num{color:rgba(255,255,255,0.6);font-size:10px;font-family:monospace}
  .body{padding:16px;display:flex;flex-direction:column;align-items:center;gap:12px}
  .qr-wrap{background:#F8F6F3;padding:10px;border-radius:8px}
  .details{width:100%;border-top:1px solid #eee;padding-top:12px;display:grid;grid-template-columns:1fr 1fr;gap:6px 12px}
  .detail-item{display:flex;flex-direction:column}
  .detail-label{font-size:9px;color:#9ca3af;font-weight:600;text-transform:uppercase;letter-spacing:.5px;margin-bottom:1px}
  .detail-value{font-size:12px;font-weight:700;color:#1C2B4A}
  .url{font-size:9px;color:#9ca3af;text-align:center;margin-top:4px;word-break:break-all}
  .footer{background:#F8F6F3;padding:8px 16px;text-align:center;border-top:1px solid #eee}
  .footer-text{font-size:9px;color:#9ca3af}
  @media print{body{padding:0}@page{margin:0}}
</style></head><body>
<div class="tag">
  <div class="header">
    <span class="brand">✂ StitchFlow</span>
    <span class="order-num">${order.orderNumber}</span>
  </div>
  <div class="body">
    <div class="qr-wrap">${svgHtml}</div>
    <div class="details">
      <div class="detail-item">
        <span class="detail-label">Customer</span>
        <span class="detail-value">${order.customerName}</span>
      </div>
      <div class="detail-item">
        <span class="detail-label">Garment</span>
        <span class="detail-value">${order.garmentType}</span>
      </div>
      <div class="detail-item">
        <span class="detail-label">Due Date</span>
        <span class="detail-value">${fmtDate(order.promisedDeliveryDate)}</span>
      </div>
      <div class="detail-item">
        <span class="detail-label">Assigned To</span>
        <span class="detail-value">${order.assignedStaffName ?? "—"}</span>
      </div>
      ${order.customerPhone ? `<div class="detail-item" style="grid-column:1/-1"><span class="detail-label">Phone</span><span class="detail-value">${order.customerPhone}</span></div>` : ""}
    </div>
    <span class="url">Scan to track → ${trackingUrl}</span>
  </div>
  <div class="footer">
    <span class="footer-text">Scan QR code for live production tracking</span>
  </div>
</div>
<script>window.onload=()=>setTimeout(()=>{window.print();},300)</script>
</body></html>`);
    win.document.close();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl overflow-hidden w-[380px]">
        {/* Modal header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div>
            <h2 className="text-[15px] font-bold text-[#1C2B4A]">Order Tag</h2>
            <p className="text-[11px] text-gray-400 mt-0.5">Print and attach to the garment</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors">
            <X size={16} className="text-gray-400" />
          </button>
        </div>

        {/* Tag preview */}
        <div className="p-5 bg-[#F8F6F3]">
          <div ref={tagRef} className="bg-white border-2 border-[#1C2B4A] rounded-xl overflow-hidden mx-auto" style={{ maxWidth: 320 }}>
            {/* Tag header */}
            <div className="bg-[#1C2B4A] px-4 py-3 flex items-center justify-between">
              <span className="text-[#C8963E] text-[12px] font-black tracking-widest uppercase">✂ StitchFlow</span>
              <span className="text-white/50 text-[10px] font-mono">{order.orderNumber}</span>
            </div>
            {/* Tag body */}
            <div className="p-4 flex flex-col items-center gap-3">
              <div className="bg-[#F8F6F3] p-2.5 rounded-lg">
                <QRCodeSVG value={trackingUrl} size={140} level="M" />
              </div>
              <div className="w-full border-t border-gray-100 pt-3 grid grid-cols-2 gap-x-4 gap-y-2">
                {[
                  ["Customer", order.customerName],
                  ["Garment", order.garmentType],
                  ["Due Date", fmtDate(order.promisedDeliveryDate)],
                  ["Worker", order.assignedStaffName ?? "—"],
                ].map(([label, val]) => (
                  <div key={label}>
                    <p className="text-[9px] text-gray-400 font-semibold uppercase tracking-wide">{label}</p>
                    <p className="text-[12px] font-bold text-[#1C2B4A] truncate">{val}</p>
                  </div>
                ))}
              </div>
              <p className="text-[9px] text-gray-400 text-center">Scan for live production tracking</p>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="px-5 py-4 flex items-center justify-between border-t border-gray-100">
          <p className="text-[11px] text-gray-400">Opens print dialog in new window</p>
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 px-5 py-2.5 bg-[#1C2B4A] text-white rounded-xl text-[13px] font-bold hover:bg-[#243659] transition-colors"
          >
            <Printer size={14} /> Print Tag
          </button>
        </div>
      </div>
    </div>
  );
}
