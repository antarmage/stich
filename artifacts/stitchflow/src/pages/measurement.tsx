import { useState, useRef, Fragment } from "react";
import {
  useGetCustomer, useListMeasurements, useCreateMeasurement,
  getListMeasurementsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Textarea } from "@/components/ui/textarea";
import {
  Check, ChevronRight, Loader2, Pencil, Plus, RotateCcw, X, Image, FileText,
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { GARMENT_TYPES, DEFAULT_MEASUREMENTS, GARMENT_DESIGN_STYLES } from "@/lib/measurement-data";

// ─── Garment icon SVG paths (24×24 viewBox) ───────────────────────────────────

const GARMENT_ICON_D: Record<string, string[]> = {
  "Blouse":        ["M4 22V11L8 6Q12 10 16 6L20 11V22Z", "M9 6L10 11", "M15 6L14 11"],
  "Salwar Kameez": ["M3 24V11L7 5Q12 9 17 5L21 11V24Z", "M3 11L1 8", "M21 11L23 8"],
  "Lehenga":       ["M6 11L6 9L8 6Q12 9 16 6L18 9L18 11Z", "M6 9L4 7", "M18 9L20 7", "M2 23L6 11L18 11L22 23Q12 25 2 23Z"],
  "Saree":         ["M4 21V11L8 6Q12 9 16 6L20 11V21Z", "M20 21Q12 18 4 23Q8 25 12 24"],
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
      stroke={color} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
      {ds.map((d, i) => <path key={i} d={d}/>)}
    </svg>
  );
}

// ─── Body annotation positions – calibrated for 768×940 photo, displayed 185×258 ─

type AnnotPt = { bx: number; by: number; lx: number; ly: number; anchor: "end" | "start" };

// SVG viewBox "0 0 340 262". Image at x=80 y=2 w=185 h=258 (preserveAspectRatio="none").
// x-scale = 185/768 ≈ 0.241  |  y-scale = 258/940 ≈ 0.274  |  x-offset = 80
const FIELD_ANN: Record<string, AnnotPt> = {
  // ── Right-side labels (anchor="start", lx=268) ──────────────────────────────
  "Neck":             { bx: 164, by: 37,  lx: 268, ly: 35,  anchor: "start" },
  "Back Neck Depth":  { bx: 167, by: 44,  lx: 268, ly: 42,  anchor: "start" },
  "Neck Depth Back":  { bx: 167, by: 44,  lx: 268, ly: 42,  anchor: "start" },
  "Shoulder Width":   { bx: 200, by: 55,  lx: 268, ly: 53,  anchor: "start" },
  "Chest":            { bx: 200, by: 74,  lx: 268, ly: 72,  anchor: "start" },
  "Blouse Chest":     { bx: 200, by: 74,  lx: 268, ly: 72,  anchor: "start" },
  "Back Width":       { bx: 197, by: 82,  lx: 268, ly: 80,  anchor: "start" },
  "Waist":            { bx: 191, by: 115, lx: 268, ly: 113, anchor: "start" },
  "Blouse Waist":     { bx: 191, by: 115, lx: 268, ly: 113, anchor: "start" },
  "Waist to Hip":     { bx: 195, by: 125, lx: 268, ly: 123, anchor: "start" },
  "Hip":              { bx: 199, by: 135, lx: 268, ly: 137, anchor: "start" },
  "Blouse Length":    { bx: 174, by: 144, lx: 268, ly: 144, anchor: "start" },
  "Kameez Length":    { bx: 174, by: 144, lx: 268, ly: 144, anchor: "start" },
  "Kurta Length":     { bx: 174, by: 148, lx: 268, ly: 148, anchor: "start" },
  "Blazer Length":    { bx: 174, by: 144, lx: 268, ly: 144, anchor: "start" },
  "Shirt Length":     { bx: 174, by: 145, lx: 268, ly: 145, anchor: "start" },
  "Dress Length":     { bx: 164, by: 198, lx: 268, ly: 196, anchor: "start" },
  "Lehenga Length":   { bx: 164, by: 188, lx: 268, ly: 186, anchor: "start" },
  "Salwar Length":    { bx: 164, by: 210, lx: 268, ly: 208, anchor: "start" },
  "Rise":             { bx: 155, by: 137, lx: 268, ly: 135, anchor: "start" },
  "Thigh":            { bx: 152, by: 155, lx: 268, ly: 153, anchor: "start" },
  "Knee":             { bx: 150, by: 188, lx: 268, ly: 186, anchor: "start" },
  "Inseam":           { bx: 148, by: 205, lx: 268, ly: 203, anchor: "start" },
  "Calf":             { bx: 147, by: 214, lx: 268, ly: 212, anchor: "start" },
  "Bottom Width":     { bx: 146, by: 228, lx: 268, ly: 226, anchor: "start" },
  // ── Left-side labels (anchor="end", lx=78) ──────────────────────────────────
  "Front Neck Depth": { bx: 160, by: 45,  lx: 78,  ly: 43,  anchor: "end"   },
  "Neck Depth Front": { bx: 160, by: 45,  lx: 78,  ly: 43,  anchor: "end"   },
  "Armhole":          { bx: 129, by: 69,  lx: 78,  ly: 67,  anchor: "end"   },
  "Sleeve Length":    { bx: 115, by: 101, lx: 78,  ly: 101, anchor: "end"   },
};

// ─── Photo-based body diagram with annotation overlay ─────────────────────────

function AnnotatedBodySvg({
  fields, values, activeField, onPointClick, bodyView,
}: {
  fields: string[];
  values: Record<string, string>;
  activeField: string | null;
  onPointClick: (f: string) => void;
  bodyView: "front" | "back";
}) {
  const pts = fields.filter(f => FIELD_ANN[f]);
  return (
    <svg
      viewBox="0 0 340 262"
      width="340" height="262"
      xmlns="http://www.w3.org/2000/svg"
      overflow="visible"
      style={{ display: "block", maxWidth: "100%", flexShrink: 0 }}>
      {/* Photorealistic body image (768×940 → 185×258, transparent background) */}
      <image
        href={bodyView === "back" ? "/body-back.png" : "/body-front.png"}
        x={80} y={2} width={185} height={258}
        preserveAspectRatio="none"
      />
      {/* Annotation dots + leader lines + labels */}
      {pts.map(f => {
        const a = FIELD_ANN[f];
        const val = values[f];
        const hasVal = !!val && parseFloat(val) > 0;
        const isActive = activeField === f;
        const filled = hasVal || isActive;
        return (
          <g key={f} onClick={() => onPointClick(f)} style={{ cursor: "pointer" }}>
            <line x1={a.bx} y1={a.by} x2={a.lx} y2={a.ly}
              stroke="#C8963E" strokeWidth="0.9" strokeDasharray="3,2.5" opacity="0.75"/>
            <circle cx={a.bx} cy={a.by} r={isActive ? 8 : 7}
              fill={filled ? "#C8963E" : "white"} stroke="#C8963E" strokeWidth="1.5"/>
            <text x={a.bx} y={a.by + 3} textAnchor="middle"
              fontSize="7" fontWeight="bold" fontFamily="sans-serif"
              fill={filled ? "white" : "#C8963E"}
              style={{ pointerEvents: "none", userSelect: "none" }}>
              {hasVal ? "✓" : "+"}
            </text>
            <text
              x={a.anchor === "end" ? a.lx - 3 : a.lx + 3}
              y={a.ly + 3}
              textAnchor={a.anchor}
              fontSize="8" fontFamily="sans-serif"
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

// ─── Style tab display names ───────────────────────────────────────────────────

const TAG_LABEL: Record<string, string> = {
  "Neck": "Neck", "Neckline": "Neck", "Back Neck": "Back Neck",
  "Sleeve": "Sleeve", "Collar": "Collar", "Silhouette": "Silhouette",
  "Blouse Style": "Blouse Style", "Style": "Style", "Fit": "Fit",
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getInitialGarment() {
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
  const [viewMode, setViewMode]         = useState<"body" | "list">("body");
  const [bodyView, setBodyView]         = useState<"front" | "back">("back");
  const [activeField, setActiveField]   = useState<string | null>(null);
  const [editingField, setEditingField] = useState<string | null>(null);
  const [showNotes, setShowNotes]       = useState(false);
  const [showRefPhoto, setShowRefPhoto] = useState(false);
  const [designChoices, setDesignChoices] = useState<Record<string, string>>({});
  const [customFields, setCustomFields]   = useState<string[]>([]);
  const [styleTabs, setStyleTabs]         = useState<Record<string, string>>({});
  const [showMoreStyles, setShowMoreStyles] = useState(false);

  const listRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const fields  = [...(DEFAULT_MEASUREMENTS[garmentType] ?? []), ...customFields];
  const styles  = GARMENT_DESIGN_STYLES[garmentType] ?? [];
  const allTags = [...new Set(styles.map(s => s.tag))];
  const activeStyleTab = styleTabs[garmentType] ?? allTags[0] ?? "";
  const tabStyles = styles.filter(s => s.tag === activeStyleTab);
  const backNeckStyles = styles.filter(s => s.tag === "Back Neck");
  const showBackNeckSection = backNeckStyles.length > 0 && activeStyleTab !== "Back Neck";
  const displayedStyles = showMoreStyles ? tabStyles : tabStyles.slice(0, 9);

  const prevMeas = measurements?.find(m => m.garmentType === garmentType);
  const prevVals = (prevMeas?.values ?? {}) as Record<string, number>;
  const enteredCount = fields.filter(f => { const v = parseFloat(values[f] ?? ""); return !isNaN(v) && v > 0; }).length;

  const goBack = () => navigate(`/customers?selected=${id}`);

  const handleGarmentChange = (g: string) => {
    setGarmentType(g);
    setValues({});
    setNotes("");
    setActiveField(null);
    setEditingField(null);
    setCustomFields([]);
    setShowMoreStyles(false);
    if (step === 1) setStep(2);
  };

  const handleBodyPointClick = (f: string) => {
    setActiveField(f);
    setEditingField(f);
    listRefs.current[f]?.scrollIntoView({ behavior: "smooth", block: "nearest" });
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
      .filter(([, name]) => name)
      .map(([tag, name]) => `${tag}: ${name}`)
      .join(", ");
    const fullNotes = [styleNote, notes].filter(Boolean).join("\n");
    createMeasurement(
      { customerId: id, data: { garmentType, values: numVals, notes: fullNotes || undefined } },
      { onSuccess: () => { qc.invalidateQueries({ queryKey: getListMeasurementsQueryKey(id) }); goBack(); } }
    );
  };

  if (!customer) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">
      <Loader2 size={16} className="animate-spin mr-2"/> Loading…
    </div>;
  }

  const STEPS = ["Select Garment", "Take Measurements", "Review & Save"] as const;

  return (
    <div className="flex flex-col bg-[#F8F6F3]" style={{ height: "calc(100vh - 64px)" }}>

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="shrink-0 flex items-center gap-4 px-5 py-3 bg-white border-b border-border shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#C8963E]/15 flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#C8963E" strokeWidth="1.6" strokeLinecap="round">
              <path d="M3 22V11L7 6Q12 10 17 6L21 11V22Z"/>
            </svg>
          </div>
          <div>
            <p className="text-[14px] font-bold text-[#1C2B4A] leading-none">Record Measurement</p>
            <p className="text-[12px] text-muted-foreground mt-0.5">{customer.name}</p>
          </div>
        </div>

        {/* Step indicator */}
        <div className="flex-1 flex items-center justify-center">
          {STEPS.map((label, idx) => {
            const sn = (idx + 1) as 1 | 2 | 3;
            const done = step > sn;
            const active = step === sn;
            return (
              <Fragment key={label}>
                <button onClick={() => setStep(sn)}
                  className="flex items-center gap-1.5 hover:opacity-80 transition-opacity">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${
                    done || active ? "bg-[#1C2B4A] text-white" : "bg-white border-2 border-gray-200 text-gray-400"
                  }`}>
                    {done ? <Check size={10}/> : sn}
                  </div>
                  <span className={`text-[12px] whitespace-nowrap ${
                    active ? "font-semibold text-[#1C2B4A]" : done ? "text-[#1C2B4A]/70 font-medium" : "text-gray-400"
                  }`}>{label}</span>
                </button>
                {idx < 2 && (
                  <div className="flex items-center gap-0.5 mx-2">
                    {[0,1,2,3,4,5,6].map(i => (
                      <div key={i} className={`w-2 h-px rounded-full ${step > sn ? "bg-[#1C2B4A]/60" : "bg-gray-200"}`}/>
                    ))}
                  </div>
                )}
              </Fragment>
            );
          })}
        </div>

        <button onClick={goBack}
          className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted transition-colors">
          <X size={15}/>
        </button>
      </div>

      {/* ── Four-column body ───────────────────────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── Col 1: Garment list 154px ───────────────────────────────────── */}
        <div className="w-[154px] shrink-0 border-r border-border bg-white flex flex-col overflow-hidden">
          <p className="px-3 pt-3 pb-2 text-[9px] font-black uppercase tracking-[0.15em] text-muted-foreground">
            Select Garment
          </p>
          <div className="flex-1 overflow-y-auto pb-3">
            {GARMENT_TYPES.map(g => {
              const active = garmentType === g;
              return (
                <button key={g} onClick={() => handleGarmentChange(g)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-left transition-all ${
                    active ? "bg-[#1C2B4A] text-white" : "text-foreground hover:bg-[#F8F6F3]"
                  }`}>
                  <GarmentIconSvg type={g} active={active}/>
                  <span className="text-[13px] font-medium truncate">{g}</span>
                </button>
              );
            })}
            <div className="px-3 mt-2">
              <button
                onClick={() => {
                  const name = window.prompt("Enter custom garment name:");
                  if (name?.trim() && !GARMENT_TYPES.includes(name.trim())) handleGarmentChange(name.trim());
                }}
                className="w-full flex items-center justify-center gap-1.5 py-2 border border-dashed border-[#C8963E]/60 rounded-lg text-[12px] text-[#C8963E] font-medium hover:bg-[#C8963E]/5 transition-colors"
              >
                <Plus size={12}/> Custom Garment
              </button>
            </div>
          </div>
        </div>

        {/* ── Step 3 review ────────────────────────────────────────────────── */}
        {step === 3 ? (
          <div className="flex-1 overflow-y-auto p-8">
            <ReviewContent
              garmentType={garmentType} fields={fields} values={values} prevVals={prevVals}
              designChoices={designChoices} notes={notes} onNotesChange={setNotes}
            />
          </div>
        ) : (
          <>
            {/* ── Col 2: Body diagram ──────────────────────────────────────── */}
            <div className="flex flex-col border-r border-border bg-white overflow-hidden"
              style={{ width: 360, flexShrink: 0 }}>
              {/* Toolbar */}
              <div className="flex items-center gap-2 px-3 pt-3 pb-2.5 border-b border-border/50 shrink-0 flex-wrap">
                <div className="flex items-center bg-[#F2F0ED] rounded-lg p-0.5 gap-0.5">
                  {(["body", "list"] as const).map(m => (
                    <button key={m} onClick={() => setViewMode(m)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-semibold transition-all ${
                        viewMode === m ? "bg-white shadow-sm text-[#1C2B4A]" : "text-muted-foreground hover:text-foreground"
                      }`}>
                      {m === "body" ? (
                        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="7" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/></svg>
                      ) : (
                        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
                      )}
                      {m === "body" ? "Body View" : "List View"}
                    </button>
                  ))}
                </div>
                <div className="flex-1"/>
                <button onClick={() => { setShowRefPhoto(p => !p); setShowNotes(false); }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium transition-all ${showRefPhoto ? "bg-[#1C2B4A] text-white" : "border border-border text-muted-foreground hover:text-foreground hover:border-[#1C2B4A]/40"}`}>
                  <Image size={12}/> Reference Photo
                </button>
                <button onClick={() => { setShowNotes(p => !p); setShowRefPhoto(false); }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium transition-all ${showNotes ? "bg-[#1C2B4A] text-white" : "border border-border text-muted-foreground hover:text-foreground hover:border-[#1C2B4A]/40"}`}>
                  <FileText size={12}/> Notes
                </button>
              </div>

              {/* Reference photo panel */}
              {showRefPhoto && (
                <div className="border-b border-border/50 px-4 py-3 bg-muted/20 text-center text-[12px] text-muted-foreground">
                  No reference photos added yet. Upload from the Design Board tab.
                </div>
              )}

              {/* Notes panel */}
              {showNotes && (
                <div className="border-b border-border/50 px-3 py-2 bg-white">
                  <textarea
                    placeholder="Add fitting notes…"
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    rows={2}
                    className="w-full text-[12px] resize-none bg-transparent focus:outline-none placeholder:text-muted-foreground/50"
                  />
                </div>
              )}

              {/* Body diagram info text */}
              {step === 2 && viewMode === "body" && (
                <p className="px-4 pt-2 pb-0 text-[11px] text-muted-foreground shrink-0">
                  Tap on a measurement point to enter value
                </p>
              )}

              {/* Body / List view */}
              {step === 1 ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 text-center">
                  <div className="w-16 h-16 rounded-full bg-[#1C2B4A]/6 flex items-center justify-center">
                    <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#1C2B4A" strokeWidth="1.2" opacity="0.35">
                      <circle cx="12" cy="7" r="5"/><path d="M5 22v-3a7 7 0 0 1 14 0v3"/>
                    </svg>
                  </div>
                  <p className="text-[13px] font-semibold text-foreground">Select a garment to start</p>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    Choose a garment from the left panel to see measurement points
                  </p>
                  <button onClick={() => setStep(2)}
                    className="mt-1 px-5 py-2 bg-[#1C2B4A] text-white text-[13px] rounded-lg hover:bg-[#1C2B4A]/90">
                    Continue with {garmentType}
                  </button>
                </div>
              ) : viewMode === "body" ? (
                <div className="flex-1 overflow-y-auto flex flex-col items-center py-2 gap-2">
                  <AnnotatedBodySvg fields={fields} values={values} activeField={activeField} onPointClick={handleBodyPointClick} bodyView={bodyView}/>
                  <div className="flex border border-border rounded-lg overflow-hidden text-[12px] shrink-0 mb-1">
                    {(["Front View", "Back View"] as const).map(v => {
                      const isSel = v === "Front View" ? bodyView === "front" : bodyView === "back";
                      return (
                        <button key={v} onClick={() => setBodyView(v === "Front View" ? "front" : "back")}
                          className={`px-4 py-1.5 transition-colors font-medium ${
                            isSel ? "bg-[#C8963E] text-white" : "bg-white text-muted-foreground hover:text-foreground"
                          }`}>{v}</button>
                      );
                    })}
                  </div>
                  <div className="flex items-start gap-1.5 text-[10px] text-muted-foreground/70 px-4 pb-2">
                    <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 mt-0.5"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
                    <span>Tap on <span className="text-[#C8963E] font-semibold">+</span> to add measurement · All measurements are in inches</span>
                  </div>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto">
                  {fields.map((f, idx) => {
                    const val = values[f];
                    const hasVal = !!val && parseFloat(val) > 0;
                    return (
                      <div key={f} className={`flex items-center gap-2 px-3 py-2.5 border-b border-border/25 ${activeField === f ? "bg-[#C8963E]/6" : "hover:bg-muted/20"}`}>
                        <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0 ${hasVal ? "bg-[#C8963E] text-white" : "bg-[#1C2B4A] text-white"}`}>
                          {hasVal ? <Check size={9}/> : idx + 1}
                        </span>
                        <span className="flex-1 text-[12px]">{f}</span>
                        <span className={`text-[12px] font-medium ${hasVal ? "text-foreground" : "text-muted-foreground/40"}`}>
                          {hasVal ? parseFloat(val).toFixed(2) : "—"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ── Col 3: Measurements list 210px ───────────────────────────── */}
            <div className="flex flex-col border-r border-border bg-[#FAFAF8] overflow-hidden" style={{ width: 210, flexShrink: 0 }}>
              <div className="flex items-center gap-1 px-3 pt-3 pb-2.5 border-b border-border/50 shrink-0">
                <span className="flex-1 text-[9px] font-black uppercase tracking-[0.15em] text-muted-foreground">Measurements</span>
                <span className="text-[10px] text-muted-foreground">inches</span>
                <button className="ml-1 text-muted-foreground hover:text-foreground" onClick={() => setEditingField(editingField ? null : (fields[0] ?? null))}>
                  <Pencil size={11}/>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto">
                {fields.map((f, idx) => {
                  const val = values[f];
                  const hasVal = !!val && parseFloat(val) > 0;
                  const isEditing = editingField === f;
                  const isActive = activeField === f;
                  const prev = prevVals[f];
                  return (
                    <div key={f} ref={el => { listRefs.current[f] = el; }}
                      className={`flex items-center gap-2 px-3 py-2.5 border-b border-border/20 transition-colors ${isActive ? "bg-[#C8963E]/8" : "hover:bg-muted/20"}`}>
                      <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0 ${hasVal ? "bg-[#C8963E] text-white" : "bg-[#1C2B4A] text-white"}`}>
                        {hasVal ? <Check size={9}/> : idx + 1}
                      </span>
                      <span className="flex-1 text-[12px] text-foreground truncate">{f}</span>
                      {isEditing ? (
                        <input type="number" step="0.25" min="0"
                          value={val ?? ""}
                          placeholder={prev != null ? String(prev) : "0.00"}
                          onChange={e => setValues(p => ({ ...p, [f]: e.target.value }))}
                          onBlur={() => setEditingField(null)}
                          onKeyDown={e => {
                            if (e.key === "Enter") {
                              const nf = fields[idx + 1];
                              setEditingField(nf ?? null);
                              if (nf) { setActiveField(nf); listRefs.current[nf]?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
                            }
                            if (e.key === "Escape") setEditingField(null);
                          }}
                          autoFocus
                          className="w-16 text-right text-[12px] border border-[#C8963E] rounded px-1.5 py-0.5 focus:outline-none bg-white"
                        />
                      ) : (
                        <button onClick={() => { setEditingField(f); setActiveField(f); }} className="flex items-center gap-1 group">
                          <span className={`text-[12px] font-medium ${hasVal ? "text-foreground" : prev != null ? "text-amber-500/80 italic" : "text-muted-foreground/40"}`}>
                            {hasVal ? parseFloat(val).toFixed(2) : prev != null ? prev.toFixed(1) : "0.00"}
                          </span>
                          <Pencil size={10} className="text-muted-foreground/30 group-hover:text-muted-foreground ml-0.5 transition-colors"/>
                        </button>
                      )}
                    </div>
                  );
                })}
                <button onClick={() => {
                  const name = window.prompt("Custom measurement name:");
                  if (name?.trim() && !fields.includes(name.trim())) setCustomFields(p => [...p, name.trim()]);
                }} className="w-full flex items-center gap-1.5 px-3 py-2.5 text-[12px] text-[#C8963E] hover:bg-[#C8963E]/5 transition-colors">
                  <Plus size={12}/> Add Custom Measurement
                </button>
              </div>

              {prevMeas && (
                <div className="px-3 py-2 border-t border-border/30 text-[10px] text-muted-foreground">
                  Italic = prev. ({format(parseISO(prevMeas.createdAt), "MMM d, yyyy")})
                </div>
              )}
            </div>

            {/* ── Col 4: Design styles 255px ───────────────────────────────── */}
            {allTags.length > 0 && (
              <div className="flex flex-col bg-white overflow-hidden" style={{ width: 255, flexShrink: 0 }}>
                {/* Title */}
                <div className="px-4 pt-4 pb-2.5 border-b border-border/40 shrink-0">
                  <p className="text-[11px] font-black uppercase tracking-widest">
                    <span className="text-[#C8963E]">{garmentType}</span>{" DESIGN STYLE"}
                  </p>
                </div>

                {/* Tabs */}
                {allTags.length > 1 && (
                  <div className="flex shrink-0 border-b border-border">
                    {allTags.map(tag => (
                      <button key={tag}
                        onClick={() => { setStyleTabs(p => ({ ...p, [garmentType]: tag })); setShowMoreStyles(false); }}
                        className={`flex-1 py-2 text-[11px] font-semibold transition-colors ${
                          activeStyleTab === tag ? "bg-[#1C2B4A] text-white" : "text-muted-foreground hover:text-foreground hover:bg-muted/30"
                        }`}>
                        {TAG_LABEL[tag] ?? tag}
                      </button>
                    ))}
                  </div>
                )}

                {/* Primary styles grid */}
                <div className="flex-1 overflow-y-auto">
                  <div className="p-3 grid grid-cols-3 gap-1.5">
                    {displayedStyles.map(s => {
                      const sel = designChoices[s.tag] === s.name;
                      return (
                        <button key={s.name} onClick={() => handleStyleSelect(s.tag, s.name)}
                          className={`flex flex-col items-center gap-1 p-1.5 rounded-xl border transition-all ${sel ? "border-[#C8963E] bg-[#C8963E]/5 shadow-sm" : "border-border hover:border-[#C8963E]/40 hover:bg-muted/20"}`}>
                          <div className="relative w-full">
                            {sel && <div className="absolute -top-1 -right-1 w-4 h-4 bg-[#C8963E] rounded-full flex items-center justify-center z-10"><Check size={8} className="text-white"/></div>}
                            <svg viewBox={s.viewBox} width="100%" height="44" fill="none"
                              stroke={sel ? "#C8963E" : "#1C2B4A"} strokeWidth="1.3"
                              strokeLinecap="round" strokeLinejoin="round">
                              {s.paths.map((d, i) => <path key={i} d={d}/>)}
                            </svg>
                          </div>
                          <span className={`text-[10px] text-center leading-tight font-medium ${sel ? "text-[#C8963E]" : "text-muted-foreground"}`}>
                            {s.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {tabStyles.length > 9 && !showMoreStyles && (
                    <button onClick={() => setShowMoreStyles(true)}
                      className="flex items-center gap-1 px-4 pb-2 text-[12px] text-[#1C2B4A] font-semibold hover:text-[#C8963E] transition-colors">
                      View More {TAG_LABEL[activeStyleTab] ?? activeStyleTab} Styles
                      <ChevronRight size={12}/>
                    </button>
                  )}

                  {/* Back Neck secondary section */}
                  {showBackNeckSection && (
                    <div className="border-t border-border mt-1 px-3 pt-3 pb-4">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-[10px] font-black uppercase tracking-widest text-foreground">
                          Back Neck Style{" "}
                          <span className="font-normal normal-case tracking-normal text-muted-foreground">(Optional)</span>
                        </p>
                        <button className="text-[10px] text-[#1C2B4A] font-semibold hover:text-[#C8963E]">View All</button>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {backNeckStyles.slice(0, 3).map(s => {
                          const sel = designChoices[s.tag] === s.name;
                          return (
                            <button key={s.name} onClick={() => handleStyleSelect(s.tag, s.name)}
                              className={`flex flex-col items-center gap-1 p-1.5 rounded-xl border transition-all ${sel ? "border-[#C8963E] bg-[#C8963E]/5" : "border-border hover:border-[#C8963E]/40"}`}>
                              <div className="relative w-full">
                                {sel && <div className="absolute -top-1 -right-1 w-4 h-4 bg-[#C8963E] rounded-full flex items-center justify-center z-10"><Check size={8} className="text-white"/></div>}
                                <svg viewBox={s.viewBox} width="100%" height="38" fill="none"
                                  stroke={sel ? "#C8963E" : "#1C2B4A"} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                                  {s.paths.map((d, i) => <path key={i} d={d}/>)}
                                </svg>
                              </div>
                              <span className={`text-[10px] text-center font-medium ${sel ? "text-[#C8963E]" : "text-muted-foreground"}`}>
                                {s.name}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <button
                        onClick={() => handleStyleSelect("Back Neck", "")}
                        className={`w-full mt-2 py-2 rounded-xl border text-[12px] font-semibold transition-colors ${
                          !designChoices["Back Neck"]
                            ? "border-[#1C2B4A] bg-[#1C2B4A] text-white"
                            : "border-border text-muted-foreground hover:border-[#1C2B4A] hover:text-[#1C2B4A]"
                        }`}>
                        None / Simple Back
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Footer ─────────────────────────────────────────────────────────── */}
      <div className="shrink-0 flex items-center gap-3 px-5 py-3 bg-white border-t border-border">
        <button onClick={handleClearAll}
          className="flex items-center gap-1.5 text-[13px] text-[#E05A2B] hover:text-[#C04820] font-semibold transition-colors">
          <RotateCcw size={13}/> Clear All
        </button>
        {step === 2 && enteredCount > 0 && (
          <span className="text-[11px] text-muted-foreground">{enteredCount}/{fields.length} entered</span>
        )}
        <div className="flex-1"/>
        <button onClick={step === 3 ? () => setStep(2) : goBack}
          className="px-5 py-2 text-[13px] font-semibold text-foreground border border-border rounded-lg hover:bg-muted transition-colors">
          Cancel
        </button>
        {step === 3 ? (
          <button onClick={handleSave} disabled={isPending}
            className="flex items-center gap-2 px-5 py-2 bg-[#1C2B4A] text-white text-[13px] font-semibold rounded-lg hover:bg-[#1C2B4A]/90 transition-colors disabled:opacity-60">
            {isPending ? <Loader2 size={14} className="animate-spin"/> : (
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
            )}
            {isPending ? "Saving…" : "Save Measurements"}
          </button>
        ) : (
          <button onClick={() => setStep(step === 1 ? 2 : 3)}
            className="flex items-center gap-2 px-5 py-2 bg-[#1C2B4A] text-white text-[13px] font-semibold rounded-lg hover:bg-[#1C2B4A]/90 transition-colors">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
            {step === 1 ? "Continue" : "Save Measurements"}
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Review content ───────────────────────────────────────────────────────────

function ReviewContent({
  garmentType, fields, values, prevVals, designChoices, notes, onNotesChange,
}: {
  garmentType: string; fields: string[]; values: Record<string, string>;
  prevVals: Record<string, number>; designChoices: Record<string, string>;
  notes: string; onNotesChange: (v: string) => void;
}) {
  const entered = fields.filter(f => { const v = parseFloat(values[f] ?? ""); return !isNaN(v) && v > 0; });
  const missing = fields.filter(f => { const v = parseFloat(values[f] ?? ""); return isNaN(v) || v <= 0; });
  const styleEntries = Object.entries(designChoices).filter(([, n]) => n);

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#1C2B4A]">Review & Save</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {garmentType} · {entered.length} of {fields.length} fields entered
          {missing.length > 0 && <span className="text-amber-600 ml-1">· {missing.length} blank</span>}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {fields.map((f, idx) => {
          const raw = values[f]; const num = parseFloat(raw ?? "");
          const hasVal = !isNaN(num) && num > 0; const prev = prevVals[f];
          return (
            <div key={f} className={`flex flex-col gap-1 px-3 py-2.5 rounded-xl border ${hasVal ? "bg-white border-border" : "bg-muted/30 border-border/50"}`}>
              <div className="flex items-center gap-1.5">
                <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold ${hasVal ? "bg-[#C8963E] text-white" : "bg-gray-200 text-gray-500"}`}>{hasVal ? <Check size={8}/> : idx + 1}</span>
                <span className="text-[10px] text-muted-foreground truncate">{f}</span>
              </div>
              <span className={`text-base font-bold pl-5 ${hasVal ? "text-foreground" : "text-muted-foreground/40"}`}>
                {hasVal ? `${num}"` : prev != null ? `(${prev}")` : "—"}
              </span>
            </div>
          );
        })}
      </div>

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

      {missing.length > 0 && (
        <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
          <span className="font-semibold">Blank fields</span> (will not be saved): {missing.join(", ")}
        </div>
      )}

      <div className="space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Fitting Notes</p>
        <Textarea placeholder="Special fitting notes, posture details, style preferences…"
          value={notes} onChange={e => onNotesChange(e.target.value)} rows={3} className="resize-none text-sm"/>
      </div>
    </div>
  );
}
