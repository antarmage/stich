import { useState, useRef, Fragment } from "react";
import {
  useGetCustomer, useListMeasurements, useCreateMeasurement,
  getListMeasurementsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Textarea } from "@/components/ui/textarea";
import {
  Check, ChevronLeft, Loader2, Pencil, Plus, RotateCcw,
  AlignJustify, User, X,
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { GARMENT_TYPES, DEFAULT_MEASUREMENTS, GARMENT_DESIGN_STYLES } from "@/lib/measurement-data";

// ─── Garment icon paths (24×24 viewBox) ───────────────────────────────────────

const GARMENT_ICON_D: Record<string, string[]> = {
  "Blouse":        ["M3 22V11L7 6Q12 10 17 6L21 11V22Z"],
  "Salwar Kameez": ["M3 23V11L7 5Q12 9 17 5L21 11V23Z", "M3 11L1 8", "M21 11L23 8"],
  "Lehenga":       ["M6 11L6 9L8 6Q12 9 16 6L18 9L18 11Z", "M2 23L6 11L18 11L22 23Q12 25 2 23Z", "M6 9L4 7", "M18 9L20 7"],
  "Saree":         ["M4 21V11L8 6Q12 9 16 6L20 11V21Z", "M20 21Q12 18 4 23"],
  "Kurta":         ["M3 23V11L7 5Q12 9 17 5L21 11V23Z", "M3 11L1 8", "M21 11L23 8"],
  "Blazer":        ["M2 23V11L7 5L10 8L12 6L14 8L17 5L22 11V23Z", "M10 8L10 23", "M14 8L14 23"],
  "Shirt":         ["M2 23V11L7 5L10 8L12 5L14 8L17 5L22 11V23Z", "M12 8L12 23"],
  "Trousers":      ["M5 23L8 11L11 11L12 17L13 17L16 11L19 11L22 23Z", "M8 11V8H16V11"],
  "Dress":         ["M3 22V11L7 5Q12 9 17 5L21 11V22Q12 24 3 22Z", "M3 11L1 8", "M21 11L23 8"],
};

function GarmentIconSvg({ type, active }: { type: string; active: boolean }) {
  const ds = GARMENT_ICON_D[type] ?? GARMENT_ICON_D["Blouse"];
  const color = active ? "white" : "#1C2B4A";
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
      stroke={color} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
      {ds.map((d, i) => <path key={i} d={d}/>)}
    </svg>
  );
}

// ─── Body annotation positions (body SVG is 140×260 space) ───────────────────

type AnnotPt = { bx: number; by: number; lx: number; ly: number; anchor: "end" | "start" };

const FIELD_ANN: Record<string, AnnotPt> = {
  "Neck":             { bx: 70,  by: 42,  lx: 196, ly: 40,  anchor: "start" },
  "Shoulder Width":   { bx: 35,  by: 62,  lx: -50, ly: 60,  anchor: "end"   },
  "Chest":            { bx: 35,  by: 85,  lx: -50, ly: 82,  anchor: "end"   },
  "Blouse Chest":     { bx: 35,  by: 85,  lx: -50, ly: 82,  anchor: "end"   },
  "Waist":            { bx: 32,  by: 118, lx: -50, ly: 115, anchor: "end"   },
  "Blouse Waist":     { bx: 32,  by: 118, lx: -50, ly: 115, anchor: "end"   },
  "Hip":              { bx: 32,  by: 155, lx: -50, ly: 152, anchor: "end"   },
  "Back Width":       { bx: 105, by: 93,  lx: 196, ly: 90,  anchor: "start" },
  "Neck Depth Front": { bx: 63,  by: 50,  lx: -50, ly: 48,  anchor: "end"   },
  "Neck Depth Back":  { bx: 77,  by: 46,  lx: 196, ly: 44,  anchor: "start" },
  "Sleeve Length":    { bx: 22,  by: 100, lx: -50, ly: 100, anchor: "end"   },
  "Blouse Length":    { bx: 88,  by: 140, lx: 196, ly: 138, anchor: "start" },
  "Kameez Length":    { bx: 88,  by: 148, lx: 196, ly: 148, anchor: "start" },
  "Kurta Length":     { bx: 88,  by: 155, lx: 196, ly: 155, anchor: "start" },
  "Blazer Length":    { bx: 88,  by: 140, lx: 196, ly: 138, anchor: "start" },
  "Shirt Length":     { bx: 88,  by: 143, lx: 196, ly: 143, anchor: "start" },
  "Dress Length":     { bx: 88,  by: 165, lx: 196, ly: 163, anchor: "start" },
  "Lehenga Length":   { bx: 70,  by: 198, lx: 196, ly: 196, anchor: "start" },
  "Salwar Length":    { bx: 68,  by: 218, lx: 196, ly: 216, anchor: "start" },
  "Rise":             { bx: 64,  by: 188, lx: 196, ly: 186, anchor: "start" },
  "Thigh":            { bx: 60,  by: 200, lx: 196, ly: 198, anchor: "start" },
  "Knee":             { bx: 58,  by: 215, lx: 196, ly: 213, anchor: "start" },
  "Inseam":           { bx: 57,  by: 226, lx: 196, ly: 224, anchor: "start" },
  "Calf":             { bx: 56,  by: 235, lx: 196, ly: 233, anchor: "start" },
  "Bottom Width":     { bx: 55,  by: 244, lx: 196, ly: 242, anchor: "start" },
};

// ─── Annotated body SVG ───────────────────────────────────────────────────────

function AnnotatedBodySvg({
  fields, values, activeField, onPointClick,
}: {
  fields: string[];
  values: Record<string, string>;
  activeField: string | null;
  onPointClick: (f: string) => void;
}) {
  const pts = fields.filter(f => FIELD_ANN[f]);
  return (
    <svg
      viewBox="-55 -5 255 272"
      width="310" height="330"
      xmlns="http://www.w3.org/2000/svg"
      style={{ display: "block", maxWidth: "100%", flexShrink: 0 }}
    >
      {/* Body figure */}
      <ellipse cx="70" cy="22" rx="16" ry="18" fill="#F0EDE8" stroke="#1C2B4A" strokeWidth="1.4"/>
      <rect x="63" y="38" width="14" height="12" rx="2" fill="#F0EDE8" stroke="#1C2B4A" strokeWidth="1.4"/>
      <path d="M28,60 Q30,48 63,50 L77,50 Q110,48 112,60 L108,75 Q90,70 70,70 Q50,70 32,75Z" fill="#F0EDE8" stroke="#1C2B4A" strokeWidth="1.4"/>
      <path d="M30,72 Q20,90 22,115 Q24,125 30,128" stroke="#1C2B4A" strokeWidth="1.4" strokeLinecap="round" fill="none"/>
      <path d="M110,72 Q120,90 118,115 Q116,125 110,128" stroke="#1C2B4A" strokeWidth="1.4" strokeLinecap="round" fill="none"/>
      <path d="M32,75 Q28,90 30,105 Q32,115 38,125 Q46,135 52,140 L52,185 L88,185 L88,140 Q94,135 102,125 Q108,115 110,105 Q112,90 108,75 Q90,70 70,70 Q50,70 32,75Z" fill="#F0EDE8" stroke="#1C2B4A" strokeWidth="1.4"/>
      <path d="M52,185 L48,255 Q56,258 64,255 L68,195 L72,255 Q80,258 88,255 L88,185 Q70,190 52,185Z" fill="#F0EDE8" stroke="#1C2B4A" strokeWidth="1.4"/>

      {/* Annotation points */}
      {pts.map(f => {
        const a = FIELD_ANN[f];
        const val = values[f];
        const hasVal = !!val && parseFloat(val) > 0;
        const isActive = activeField === f;
        const filled = hasVal || isActive;
        return (
          <g key={f} onClick={() => onPointClick(f)} style={{ cursor: "pointer" }}>
            <line x1={a.bx} y1={a.by} x2={a.lx} y2={a.ly}
              stroke="#C8963E" strokeWidth="0.85" strokeDasharray="3,2" opacity="0.7"/>
            <circle cx={a.bx} cy={a.by} r={isActive ? 7.5 : 6.5}
              fill={filled ? "#C8963E" : "white"}
              stroke="#C8963E" strokeWidth="1.5"/>
            <text x={a.bx} y={a.by + 2.8} textAnchor="middle"
              fontSize="6.5" fontWeight="bold" fontFamily="sans-serif"
              fill={filled ? "white" : "#C8963E"}
              style={{ pointerEvents: "none", userSelect: "none" }}>
              {hasVal ? "✓" : "+"}
            </text>
            <text
              x={a.anchor === "end" ? a.lx - 3 : a.lx + 3}
              y={a.ly + 3}
              textAnchor={a.anchor}
              fontSize="7.5" fontFamily="sans-serif"
              fontWeight={isActive ? "600" : "400"}
              fill={isActive ? "#C8963E" : "#374151"}
              style={{ pointerEvents: "none", userSelect: "none" }}>
              {f}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getInitialGarment(): string {
  const p = new URLSearchParams(window.location.search).get("garment") ?? "";
  return GARMENT_TYPES.includes(p) ? p : "Blouse";
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function MeasurementPage({ id }: { id: number }) {
  const [, navigate] = useLocation();
  const qc = useQueryClient();

  const { data: customer } = useGetCustomer(id);
  const { data: measurements } = useListMeasurements(id);
  const { mutate: createMeasurement, isPending } = useCreateMeasurement();

  const [garmentType, setGarmentType] = useState(getInitialGarment);
  const [values, setValues]           = useState<Record<string, string>>({});
  const [notes, setNotes]             = useState("");
  const [step, setStep]               = useState<1 | 2 | 3>(() => {
    const p = new URLSearchParams(window.location.search).get("garment");
    return p && GARMENT_TYPES.includes(p) ? 2 : 1;
  });
  const [viewMode, setViewMode]       = useState<"body" | "list">("body");
  const [bodyView, setBodyView]       = useState<"front" | "back">("back");
  const [activeField, setActiveField] = useState<string | null>(null);
  const [editingField, setEditingField] = useState<string | null>(null);
  const [activeStyleTab, setActiveStyleTab] = useState<Record<string, string>>({});
  const [designChoices, setDesignChoices]   = useState<Record<string, string>>({});
  const [customFields, setCustomFields] = useState<string[]>([]);

  const listRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const fields  = [...(DEFAULT_MEASUREMENTS[garmentType] ?? []), ...customFields];
  const styles  = GARMENT_DESIGN_STYLES[garmentType] ?? [];
  const styleTags = [...new Set(styles.map(s => s.tag))];
  const curStyleTab = activeStyleTab[garmentType] ?? styleTags[0] ?? "";
  const tabStyles = styles.filter(s => s.tag === curStyleTab);

  const prevMeas = measurements?.find(m => m.garmentType === garmentType);
  const prevVals = (prevMeas?.values ?? {}) as Record<string, number>;

  const enteredCount = fields.filter(f => {
    const v = parseFloat(values[f] ?? "");
    return !isNaN(v) && v > 0;
  }).length;

  const goBack = () => navigate(`/customers?selected=${id}`);

  const handleGarmentChange = (g: string) => {
    setGarmentType(g);
    setValues({});
    setNotes("");
    setActiveField(null);
    setEditingField(null);
    setCustomFields([]);
    setStep(2);
  };

  const handleBodyPointClick = (f: string) => {
    setActiveField(f);
    setEditingField(f);
    listRefs.current[f]?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const handleValueChange = (f: string, v: string) => {
    setValues(p => ({ ...p, [f]: v }));
  };

  const handleStyleSelect = (tag: string, name: string) => {
    setDesignChoices(p => ({ ...p, [tag]: name }));
  };

  const handleClearAll = () => {
    setValues({});
    setDesignChoices({});
    setNotes("");
    setActiveField(null);
    setEditingField(null);
  };

  const handleSave = () => {
    const numVals: Record<string, number> = {};
    for (const f of fields) {
      const v = parseFloat(values[f] ?? "");
      if (!isNaN(v) && v > 0) numVals[f] = v;
    }
    const styleNote = Object.entries(designChoices)
      .map(([tag, name]) => `${tag}: ${name}`)
      .join(", ");
    const fullNotes = [styleNote, notes].filter(Boolean).join("\n");

    createMeasurement(
      { customerId: id, data: { garmentType, values: numVals, notes: fullNotes || undefined } },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getListMeasurementsQueryKey(id) });
          goBack();
        },
      }
    );
  };

  if (!customer) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">
        <Loader2 size={16} className="animate-spin mr-2"/> Loading…
      </div>
    );
  }

  const STEPS = ["Select Garment", "Take Measurements", "Review & Save"] as const;

  return (
    <div className="flex flex-col bg-[#F8F6F3]" style={{ height: "calc(100vh - 64px)" }}>

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="shrink-0 flex items-center gap-4 px-6 py-3.5 bg-white border-b border-border shadow-sm">
        {/* Left: icon + title + customer */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#1C2B4A] flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="white" strokeWidth="1.6" strokeLinecap="round">
              <path d="M3 22V11L7 6Q12 10 17 6L21 11V22Z"/>
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-[#1C2B4A] leading-none">Record Measurement</p>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">{customer.name}</p>
          </div>
        </div>

        {/* Centre: step indicator */}
        <div className="flex-1 flex items-center justify-center gap-0">
          {STEPS.map((label, idx) => {
            const sn = idx + 1;
            const done   = step > sn;
            const active = step === sn;
            return (
              <Fragment key={label}>
                <button
                  onClick={() => setStep(sn as 1 | 2 | 3)}
                  className="flex items-center gap-1.5 group"
                >
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    done || active ? "bg-[#1C2B4A] text-white" : "bg-gray-100 text-gray-400 border border-gray-200"
                  }`}>
                    {done ? <Check size={11}/> : sn}
                  </div>
                  <span className={`text-[13px] whitespace-nowrap transition-colors ${
                    active ? "font-semibold text-[#1C2B4A]" : done ? "text-[#1C2B4A]/70" : "text-gray-400"
                  }`}>{label}</span>
                </button>
                {idx < 2 && (
                  <div className={`w-10 h-px mx-2 ${step > sn ? "bg-[#1C2B4A]" : "bg-gray-200"}`}/>
                )}
              </Fragment>
            );
          })}
        </div>

        {/* Right: close */}
        <button onClick={goBack}
          className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
          <X size={16}/>
        </button>
      </div>

      {/* ── Four-column body ───────────────────────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── Col 1: Garment list (154px) ─────────────────────────────────── */}
        <div className="w-[154px] shrink-0 border-r border-border bg-white flex flex-col overflow-hidden">
          <p className="px-3 pt-3 pb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Select Garment
          </p>
          <div className="flex-1 overflow-y-auto pb-2">
            {GARMENT_TYPES.map(g => {
              const active = garmentType === g;
              return (
                <button
                  key={g}
                  onClick={() => handleGarmentChange(g)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-left transition-colors ${
                    active
                      ? "bg-[#1C2B4A] text-white"
                      : "text-foreground hover:bg-muted/60"
                  }`}
                >
                  <GarmentIconSvg type={g} active={active}/>
                  <span className="text-[13px] font-medium truncate">{g}</span>
                </button>
              );
            })}
            {/* Custom garment button */}
            <button
              className="w-full flex items-center gap-2.5 px-3 py-2.5 mt-1 text-[13px] text-[#C8963E] border border-dashed border-[#C8963E]/50 mx-3 rounded-lg hover:bg-[#C8963E]/5 transition-colors"
              style={{ width: "calc(100% - 24px)" }}
              onClick={() => {
                const name = window.prompt("Custom garment name:");
                if (name?.trim()) handleGarmentChange(name.trim());
              }}
            >
              <Plus size={13}/>
              <span>Custom Garment</span>
            </button>
          </div>
        </div>

        {/* ── Step 3 (Review) — full-width overlay ────────────────────────── */}
        {step === 3 ? (
          <div className="flex-1 overflow-y-auto p-8">
            <ReviewContent
              garmentType={garmentType}
              fields={fields}
              values={values}
              prevVals={prevVals}
              designChoices={designChoices}
              notes={notes}
              onNotesChange={setNotes}
              onBack={() => setStep(2)}
            />
          </div>
        ) : (
          <>
            {/* ── Col 2: Body diagram ──────────────────────────────────────── */}
            <div className="flex flex-col border-r border-border bg-white overflow-hidden" style={{ minWidth: 310, maxWidth: 360, flex: "1 1 320px" }}>
              {/* Toolbar */}
              <div className="flex items-center gap-2 px-3 pt-3 pb-2 border-b border-border/50 shrink-0 flex-wrap">
                <div className="flex items-center bg-muted rounded-lg p-0.5 gap-0.5">
                  {(["body", "list"] as const).map(m => (
                    <button key={m} onClick={() => setViewMode(m)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-all ${
                        viewMode === m ? "bg-white shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                      }`}>
                      {m === "body" ? <User size={12}/> : <AlignJustify size={12}/>}
                      {m === "body" ? "Body View" : "List View"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Diagram or list view */}
              {step === 1 ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 text-center text-muted-foreground">
                  <div className="w-14 h-14 rounded-full bg-muted/60 flex items-center justify-center">
                    <User size={26} className="opacity-40"/>
                  </div>
                  <p className="text-sm font-medium">Select a garment to start</p>
                  <p className="text-xs text-muted-foreground/70 leading-relaxed">
                    Choose a garment type from the left to see the body diagram and measurement points
                  </p>
                  <button onClick={() => setStep(2)}
                    className="mt-2 px-4 py-2 bg-[#1C2B4A] text-white text-sm rounded-lg hover:bg-[#1C2B4A]/90 transition-colors">
                    Continue with {garmentType}
                  </button>
                </div>
              ) : viewMode === "body" ? (
                <div className="flex-1 overflow-y-auto flex flex-col items-center gap-2 py-3 px-2">
                  <p className="text-[11px] text-muted-foreground text-center">
                    Tap on a <span className="text-[#C8963E] font-semibold">+</span> point to enter value
                  </p>
                  <AnnotatedBodySvg
                    fields={fields}
                    values={values}
                    activeField={activeField}
                    onPointClick={handleBodyPointClick}
                  />
                  {/* Front / Back toggle */}
                  <div className="flex border border-border rounded-lg overflow-hidden text-[12px] shrink-0">
                    {(["Front View", "Back View"] as const).map(v => {
                      const isV = (v === "Front View") === (bodyView === "front");
                      return (
                        <button key={v}
                          onClick={() => setBodyView(v === "Front View" ? "front" : "back")}
                          className={`px-4 py-1.5 transition-colors ${
                            isV ? "bg-[#C8963E] text-white font-medium" : "bg-white text-muted-foreground hover:text-foreground"
                          }`}>
                          {v}
                        </button>
                      );
                    })}
                  </div>
                  {/* Info line */}
                  <p className="text-[10px] text-muted-foreground/70 text-center pb-2">
                    Tap <span className="text-[#C8963E]">+</span> to add · All measurements in inches
                  </p>
                </div>
              ) : (
                // List view (compact full-field list without body)
                <div className="flex-1 overflow-y-auto py-2">
                  {fields.map((f, idx) => {
                    const val = values[f];
                    const hasVal = !!val && parseFloat(val) > 0;
                    return (
                      <div key={f} className={`flex items-center gap-2.5 px-3 py-2 border-b border-border/30 ${activeField === f ? "bg-accent/5" : ""}`}>
                        <span className="w-5 h-5 rounded-full bg-[#1C2B4A] text-white text-[9px] flex items-center justify-center font-bold shrink-0">
                          {idx + 1}
                        </span>
                        <span className="flex-1 text-[13px]">{f}</span>
                        <span className={`text-[13px] font-medium ${hasVal ? "text-foreground" : "text-muted-foreground/50"}`}>
                          {hasVal ? parseFloat(val).toFixed(2) : "—"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ── Col 3: Measurements list ─────────────────────────────────── */}
            <div className="flex flex-col border-r border-border bg-[#FAFAF9] overflow-hidden" style={{ width: 210, flexShrink: 0 }}>
              {/* Header */}
              <div className="flex items-center gap-1.5 px-3 pt-3 pb-2 border-b border-border/50 shrink-0">
                <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex-1">
                  Measurements
                </span>
                <span className="text-[10px] text-muted-foreground">inches</span>
                <button onClick={() => setEditingField(editingField ? null : fields[0])}
                  className="text-muted-foreground hover:text-foreground ml-1">
                  <Pencil size={11}/>
                </button>
              </div>

              {/* List */}
              <div className="flex-1 overflow-y-auto">
                {fields.map((f, idx) => {
                  const val = values[f];
                  const hasVal = !!val && parseFloat(val) > 0;
                  const isEditing = editingField === f;
                  const isActive  = activeField === f;
                  const prev = prevVals[f];
                  return (
                    <div
                      key={f}
                      ref={el => { listRefs.current[f] = el; }}
                      className={`flex items-center gap-2 px-3 py-2.5 border-b border-border/25 transition-colors ${
                        isActive ? "bg-[#C8963E]/8" : "hover:bg-muted/30"
                      }`}
                    >
                      <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0 ${
                        hasVal ? "bg-[#C8963E] text-white" : "bg-[#1C2B4A] text-white"
                      }`}>
                        {hasVal ? <Check size={9}/> : idx + 1}
                      </span>
                      <span className="flex-1 text-[12px] truncate text-foreground">{f}</span>
                      {isEditing ? (
                        <input
                          type="number" step="0.25" min="0"
                          value={val ?? ""}
                          placeholder={prev != null ? `${prev}` : "0.00"}
                          onChange={e => handleValueChange(f, e.target.value)}
                          onBlur={() => setEditingField(null)}
                          onKeyDown={e => {
                            if (e.key === "Enter") {
                              const next = fields[idx + 1];
                              setEditingField(next ?? null);
                              if (next) listRefs.current[next]?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                            }
                            if (e.key === "Escape") setEditingField(null);
                          }}
                          autoFocus
                          className="w-16 text-right text-[12px] border border-[#C8963E] rounded px-1.5 py-0.5 focus:outline-none bg-white"
                        />
                      ) : (
                        <button
                          onClick={() => {
                            setEditingField(f);
                            setActiveField(f);
                          }}
                          className="flex items-center gap-1 group"
                        >
                          <span className={`text-[12px] font-medium ${hasVal ? "text-foreground" : prev != null ? "text-amber-500/80 italic" : "text-muted-foreground/50"}`}>
                            {hasVal ? parseFloat(val).toFixed(2) : prev != null ? prev.toFixed(1) : "0.00"}
                          </span>
                          <Pencil size={10} className="text-muted-foreground/40 group-hover:text-muted-foreground transition-colors ml-0.5"/>
                        </button>
                      )}
                    </div>
                  );
                })}

                {/* Add custom measurement */}
                <button
                  onClick={() => {
                    const name = window.prompt("Custom measurement name:");
                    if (name?.trim() && !fields.includes(name.trim())) {
                      setCustomFields(p => [...p, name.trim()]);
                    }
                  }}
                  className="w-full flex items-center gap-1.5 px-3 py-2.5 text-[12px] text-[#C8963E] hover:bg-[#C8963E]/5 transition-colors"
                >
                  <Plus size={12}/> Add Custom Measurement
                </button>
              </div>

              {/* Previous measurement note */}
              {prevMeas && (
                <div className="px-3 py-2 border-t border-border/30 text-[10px] text-muted-foreground">
                  Italic values from {format(parseISO(prevMeas.createdAt), "MMM d, yyyy")}
                </div>
              )}
            </div>

            {/* ── Col 4: Design styles ─────────────────────────────────────── */}
            {styleTags.length > 0 && (
              <div className="flex flex-col bg-white border-l border-border overflow-hidden" style={{ width: 255, flexShrink: 0 }}>
                {/* Title */}
                <div className="px-4 pt-4 pb-2 border-b border-border/40 shrink-0">
                  <p className="text-[11px] font-bold text-foreground uppercase tracking-widest">
                    <span className="text-[#C8963E]">{garmentType}</span> Design Style
                  </p>
                </div>

                {/* Style tabs */}
                {styleTags.length > 1 && (
                  <div className="flex border-b border-border shrink-0">
                    {styleTags.map(tag => (
                      <button
                        key={tag}
                        onClick={() => setActiveStyleTab(p => ({ ...p, [garmentType]: tag }))}
                        className={`flex-1 py-2 text-[11px] font-semibold transition-colors ${
                          curStyleTab === tag
                            ? "border-b-2 border-[#1C2B4A] text-[#1C2B4A]"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                )}

                {/* Style grid */}
                <div className="flex-1 overflow-y-auto p-3">
                  <div className="grid grid-cols-3 gap-2">
                    {tabStyles.map(s => {
                      const selected = designChoices[s.tag] === s.name;
                      return (
                        <button
                          key={s.name}
                          onClick={() => handleStyleSelect(s.tag, s.name)}
                          className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border transition-all ${
                            selected
                              ? "border-[#C8963E] bg-[#C8963E]/5 shadow-sm"
                              : "border-border hover:border-[#C8963E]/40 hover:bg-muted/30"
                          }`}
                        >
                          <div className="relative w-full">
                            {selected && (
                              <div className="absolute -top-1 -right-1 w-4 h-4 bg-[#C8963E] rounded-full flex items-center justify-center z-10">
                                <Check size={8} className="text-white"/>
                              </div>
                            )}
                            <svg viewBox={s.viewBox} width="100%" height="48" fill="none"
                              stroke={selected ? "#C8963E" : "#1C2B4A"} strokeWidth="1.3"
                              strokeLinecap="round" strokeLinejoin="round"
                              className="block">
                              {s.paths.map((d, i) => <path key={i} d={d}/>)}
                            </svg>
                          </div>
                          <span className={`text-[10px] text-center leading-tight font-medium ${selected ? "text-[#C8963E]" : "text-muted-foreground"}`}>
                            {s.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Footer ─────────────────────────────────────────────────────────── */}
      <div className="shrink-0 flex items-center gap-3 px-4 py-3 bg-white border-t border-border">
        {/* Clear all */}
        <button
          onClick={handleClearAll}
          className="flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground transition-colors"
        >
          <RotateCcw size={13}/> Clear All
        </button>

        {/* Progress pill */}
        {step === 2 && (
          <span className="text-[11px] text-muted-foreground ml-2">
            {enteredCount}/{fields.length} entered
          </span>
        )}

        <div className="flex-1"/>

        {/* Back / Cancel */}
        <button onClick={step === 3 ? () => setStep(2) : goBack}
          className="px-4 py-2 text-[13px] font-medium text-foreground border border-border rounded-lg hover:bg-muted transition-colors">
          {step === 3 ? (
            <><ChevronLeft size={14} className="inline mr-0.5"/>Back</>
          ) : "Cancel"}
        </button>

        {/* Primary CTA */}
        {step === 3 ? (
          <button
            onClick={handleSave}
            disabled={isPending}
            className="flex items-center gap-2 px-5 py-2 bg-[#1C2B4A] text-white text-[13px] font-semibold rounded-lg hover:bg-[#1C2B4A]/90 transition-colors disabled:opacity-60"
          >
            {isPending ? <Loader2 size={14} className="animate-spin"/> : (
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>
              </svg>
            )}
            {isPending ? "Saving…" : "Save Measurements"}
          </button>
        ) : (
          <button
            onClick={() => setStep(step === 1 ? 2 : 3)}
            className="flex items-center gap-2 px-5 py-2 bg-[#1C2B4A] text-white text-[13px] font-semibold rounded-lg hover:bg-[#1C2B4A]/90 transition-colors"
          >
            {step === 1 ? "Continue" : "Review & Save"}
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Review content ───────────────────────────────────────────────────────────

function ReviewContent({
  garmentType, fields, values, prevVals, designChoices, notes, onNotesChange, onBack,
}: {
  garmentType: string;
  fields: string[];
  values: Record<string, string>;
  prevVals: Record<string, number>;
  designChoices: Record<string, string>;
  notes: string;
  onNotesChange: (v: string) => void;
  onBack: () => void;
}) {
  const entered = fields.filter(f => { const v = parseFloat(values[f] ?? ""); return !isNaN(v) && v > 0; });
  const missing  = fields.filter(f => { const v = parseFloat(values[f] ?? ""); return isNaN(v) || v <= 0; });
  const styleEntries = Object.entries(designChoices);

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#1C2B4A]">Review & Save</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {garmentType} · {entered.length} of {fields.length} measurements entered
          {missing.length > 0 && <span className="text-amber-600 ml-1">· {missing.length} blank</span>}
        </p>
      </div>

      {/* Measurements grid */}
      <div className="grid grid-cols-3 gap-2">
        {fields.map((f, idx) => {
          const raw = values[f];
          const num = parseFloat(raw ?? "");
          const hasVal = !isNaN(num) && num > 0;
          const prev = prevVals[f];
          return (
            <div key={f} className={`flex flex-col gap-1 px-3 py-2.5 rounded-xl border ${
              hasVal ? "bg-white border-border" : "bg-muted/30 border-border/50"
            }`}>
              <div className="flex items-center gap-1.5">
                <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold ${
                  hasVal ? "bg-[#C8963E] text-white" : "bg-gray-200 text-gray-500"
                }`}>{hasVal ? <Check size={8}/> : idx + 1}</span>
                <span className="text-[11px] text-muted-foreground truncate">{f}</span>
              </div>
              <span className={`text-base font-bold pl-5 ${hasVal ? "text-foreground" : "text-muted-foreground/40"}`}>
                {hasVal ? `${num}"` : prev != null ? `(${prev}")` : "—"}
              </span>
            </div>
          );
        })}
      </div>

      {/* Design choices */}
      {styleEntries.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Design Choices</p>
          <div className="flex flex-wrap gap-2">
            {styleEntries.map(([tag, name]) => (
              <span key={tag} className="flex items-center gap-1.5 px-3 py-1.5 bg-[#C8963E]/10 border border-[#C8963E]/30 rounded-full text-[12px] text-[#C8963E] font-medium">
                <Check size={10}/> {tag}: {name}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Missing fields warning */}
      {missing.length > 0 && (
        <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 leading-relaxed">
          <span className="font-semibold">Blank fields</span> (will not be saved):{" "}
          {missing.join(", ")}
        </div>
      )}

      {/* Notes */}
      <div className="space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Fitting Notes</p>
        <Textarea
          placeholder="Special fitting notes, posture details, style preferences…"
          value={notes}
          onChange={e => onNotesChange(e.target.value)}
          rows={3}
          className="resize-none text-sm"
        />
      </div>
    </div>
  );
}
