import { useState, useRef, useCallback } from "react";
import {
  useListCustomerDesigns, useCreateCustomerDesign,
  getListCustomerDesignsQueryKey,
} from "@workspace/api-client-react";
import { useUpload } from "@workspace/object-storage-web";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpen, ImageIcon, Loader2, Shirt, Upload, X } from "lucide-react";
import { MEASUREMENT_GUIDES, SIZE_REFS, GARMENT_DESIGN_STYLES } from "@/lib/measurement-data";

// ─── Body callout landmark positions (in the 140×260 SVG coordinate space) ───

interface Callout {
  bx: number; by: number; // body landmark point
  lx: number; ly: number; // label anchor point
  anchor: "start" | "end";
}

const BODY_CALLOUTS: Record<string, Callout> = {
  // Left-side labels (text anchored to right edge, reading inward)
  "Shoulder Width":    { bx: 34, by: 62,  lx: -68, ly: 62,  anchor: "end" },
  "Sleeve Length":     { bx: 22, by: 102, lx: -68, ly: 102, anchor: "end" },
  // Right-side labels (text anchored to left edge, reading outward)
  "Neck":              { bx: 72, by: 40,  lx: 148, ly: 40,  anchor: "start" },
  "Neck Depth Front":  { bx: 68, by: 54,  lx: 148, ly: 51,  anchor: "start" },
  "Neck Depth Back":   { bx: 68, by: 49,  lx: 148, ly: 44,  anchor: "start" },
  "Back Width":        { bx: 104, by: 93, lx: 148, ly: 90,  anchor: "start" },
  "Blouse Length":     { bx: 88, by: 140, lx: 148, ly: 137, anchor: "start" },
  "Kameez Length":     { bx: 88, by: 148, lx: 148, ly: 148, anchor: "start" },
  "Kurta Length":      { bx: 88, by: 155, lx: 148, ly: 155, anchor: "start" },
  "Blazer Length":     { bx: 88, by: 140, lx: 148, ly: 140, anchor: "start" },
  "Shirt Length":      { bx: 88, by: 143, lx: 148, ly: 143, anchor: "start" },
  "Dress Length":      { bx: 88, by: 165, lx: 148, ly: 162, anchor: "start" },
  "Lehenga Length":    { bx: 76, by: 195, lx: 148, ly: 192, anchor: "start" },
  "Salwar Length":     { bx: 70, by: 215, lx: 148, ly: 212, anchor: "start" },
  "Rise":              { bx: 64, by: 187, lx: 148, ly: 184, anchor: "start" },
  "Thigh":             { bx: 62, by: 198, lx: 148, ly: 198, anchor: "start" },
  "Knee":              { bx: 62, by: 217, lx: 148, ly: 214, anchor: "start" },
  "Inseam":            { bx: 60, by: 228, lx: 148, ly: 228, anchor: "start" },
  "Calf":              { bx: 60, by: 235, lx: 148, ly: 235, anchor: "start" },
  "Bottom Width":      { bx: 58, by: 248, lx: 148, ly: 248, anchor: "start" },
};

// Fields already rendered as tick marks — skip to avoid duplication
const TICK_FIELDS = new Set(["Chest", "Waist", "Hip", "Blouse Chest", "Blouse Waist"]);

// ─── Body Persona SVG ─────────────────────────────────────────────────────────

export interface BodyMeasurements { chest?: number; waist?: number; hip?: number; }

// ─── Zone highlight overlays (rendered inside the SVG) ────────────────────────

function ZoneHighlight({ zone }: { zone: string }) {
  switch (zone) {
    case "Above Waist":
      return (
        <g>
          {/* Head glow */}
          <ellipse cx="70" cy="22" rx="22" ry="24" fill="#C8963E" opacity="0.18" />
          {/* Neck */}
          <rect x="59" y="36" width="22" height="16" rx="3" fill="#C8963E" opacity="0.15" />
          {/* Upper torso */}
          <path
            d="M 25,58 Q 30,46 63,49 L 77,49 Q 110,46 115,58 L 113,80 Q 95,73 70,73 Q 45,73 27,80 Z"
            fill="#C8963E" opacity="0.13"
          />
          {/* Mid torso to waist */}
          <path
            d="M 27,80 Q 24,95 28,112 Q 30,122 35,130 L 52,140 L 88,140 L 105,130 Q 110,122 112,112 Q 116,95 113,80 Q 95,73 70,73 Q 45,73 27,80 Z"
            fill="#C8963E" opacity="0.09"
          />
        </g>
      );
    case "Arms":
      return (
        <g>
          <ellipse cx="23" cy="98" rx="13" ry="32" fill="#C8963E" opacity="0.25" />
          <ellipse cx="117" cy="98" rx="13" ry="32" fill="#C8963E" opacity="0.25" />
        </g>
      );
    case "Below Waist":
      // Filled via ZoneFill (rendered before body paths); add a border ring here
      return (
        <g>
          <path
            d="M 35,130 Q 28,122 26,112 Q 24,94 27,78 Q 45,72 70,72 Q 95,72 113,78 Q 116,94 114,112 Q 112,122 105,130 Q 94,138 88,140 L 88,185 L 90,258 Q 80,260 72,257 L 68,196 L 64,257 Q 56,260 46,258 L 52,185 L 52,140 Q 46,138 35,130 Z"
            fill="none"
            stroke="#C8963E"
            strokeWidth="1"
            strokeDasharray="4,3"
            opacity="0.4"
          />
        </g>
      );
    case "Lengths":
      return (
        <g>
          {/* Full-height center length indicator */}
          <line x1="70" y1="4" x2="70" y2="256" stroke="#C8963E" strokeWidth="1.2" strokeDasharray="5,3" opacity="0.55" />
          <polygon points="68,6 72,6 70,1" fill="#C8963E" opacity="0.55" />
          <polygon points="68,254 72,254 70,259" fill="#C8963E" opacity="0.55" />
        </g>
      );
    default:
      return null;
  }
}

// Solid zone fill overlays (separate pass so they sit below tick marks)
function ZoneFill({ zone }: { zone: string }) {
  switch (zone) {
    case "Below Waist":
      return (
        <g>
          {/* Lower torso */}
          <path
            d="M 35,130 Q 46,138 52,140 L 52,185 L 88,185 L 88,140 Q 94,138 105,130 Q 112,122 114,112 Q 116,94 113,78 Q 95,72 70,72 Q 45,72 27,78 Q 24,94 26,112 Q 28,122 35,130 Z"
            fill="#C8963E" opacity="0.10"
          />
          {/* Legs */}
          <path
            d="M 52,185 L 46,258 Q 56,260 64,257 L 68,196 L 72,257 Q 80,260 90,258 L 88,185 Q 70,190 52,185 Z"
            fill="#C8963E" opacity="0.13"
          />
        </g>
      );
    default:
      return null;
  }
}

// ─── Body Persona SVG ─────────────────────────────────────────────────────────

export function BodyPersonaSvg({
  measurements,
  width = 140,
  fields,
  highlightZone,
}: {
  measurements: BodyMeasurements;
  width?: number;
  fields?: string[];        // full-page overview: show callout annotations + wide viewBox
  highlightZone?: string;   // step-mode: highlight one body zone, normal viewBox
}) {
  const { chest, waist, hip } = measurements;
  const hasAny = chest || waist || hip;
  const showCallouts = !!fields && fields.length > 0 && !highlightZone;

  // Extended viewBox only when showing callout labels (needs side margin)
  const vbX = showCallouts ? -80 : 0;
  const vbW = showCallouts ? 300 : 140;
  const vbH = showCallouts ? 265 : 260;
  const svgHeight = Math.round(width * vbH / vbW);
  const viewBox = `${vbX} -5 ${vbW} ${vbH}`;

  const callouts = showCallouts
    ? fields!.filter(f => BODY_CALLOUTS[f] && !TICK_FIELDS.has(f))
    : [];

  return (
    <div className="flex flex-col items-center gap-2">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
        Body Diagram
      </p>
      <div className="relative">
        <svg
          width={width}
          height={svgHeight}
          viewBox={viewBox}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="drop-shadow-sm"
        >
          {/* ── Zone fill (below body figure, above ticks) ── */}
          {highlightZone && <ZoneFill zone={highlightZone} />}

          {/* ── Body figure ── */}
          <ellipse cx="70" cy="22" rx="16" ry="18" fill="#F0EDE8" stroke="#1C2B4A" strokeWidth="1.5"/>
          <rect x="63" y="38" width="14" height="12" rx="2" fill="#F0EDE8" stroke="#1C2B4A" strokeWidth="1.5"/>
          <path d="M 28,60 Q 30,48 63,50 L 77,50 Q 110,48 112,60 L 108,75 Q 90,70 70,70 Q 50,70 32,75 Z" fill="#F0EDE8" stroke="#1C2B4A" strokeWidth="1.5"/>
          <path d="M 30,72 Q 20,90 22,115 Q 24,125 30,128" stroke="#1C2B4A" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
          <path d="M 110,72 Q 120,90 118,115 Q 116,125 110,128" stroke="#1C2B4A" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
          <path d="M 32,75 Q 28,90 30,105 Q 32,115 38,125 Q 46,135 52,140 L 52,185 L 88,185 L 88,140 Q 94,135 102,125 Q 108,115 110,105 Q 112,90 108,75 Q 90,70 70,70 Q 50,70 32,75 Z" fill="#F0EDE8" stroke="#1C2B4A" strokeWidth="1.5"/>
          <path d="M 52,185 L 48,255 Q 56,258 64,255 L 68,195 L 72,255 Q 80,258 88,255 L 88,185 Q 70,190 52,185 Z" fill="#F0EDE8" stroke="#1C2B4A" strokeWidth="1.5"/>

          {/* ── Chest tick ── */}
          <line x1="22" y1="85" x2="38" y2="85" stroke="#C8963E" strokeWidth="1" strokeDasharray="2,2"/>
          <line x1="102" y1="85" x2="118" y2="85" stroke="#C8963E" strokeWidth="1" strokeDasharray="2,2"/>
          <line x1="22" y1="82" x2="22" y2="88" stroke="#C8963E" strokeWidth="1"/>
          <line x1="118" y1="82" x2="118" y2="88" stroke="#C8963E" strokeWidth="1"/>
          <text x="19" y="82" textAnchor="end" fontSize="7" fill="#C8963E" fontFamily="sans-serif">Chest</text>
          {chest && <text x="121" y="89" fontSize="7.5" fill="#1C2B4A" fontFamily="sans-serif" fontWeight="600">{chest}"</text>}

          {/* ── Waist tick ── */}
          <line x1="22" y1="118" x2="32" y2="118" stroke="#C8963E" strokeWidth="1" strokeDasharray="2,2"/>
          <line x1="108" y1="118" x2="118" y2="118" stroke="#C8963E" strokeWidth="1" strokeDasharray="2,2"/>
          <line x1="22" y1="115" x2="22" y2="121" stroke="#C8963E" strokeWidth="1"/>
          <line x1="118" y1="115" x2="118" y2="121" stroke="#C8963E" strokeWidth="1"/>
          <text x="19" y="115" textAnchor="end" fontSize="7" fill="#C8963E" fontFamily="sans-serif">Waist</text>
          {waist && <text x="121" y="122" fontSize="7.5" fill="#1C2B4A" fontFamily="sans-serif" fontWeight="600">{waist}"</text>}

          {/* ── Hip tick ── */}
          <line x1="16" y1="155" x2="32" y2="155" stroke="#C8963E" strokeWidth="1" strokeDasharray="2,2"/>
          <line x1="108" y1="155" x2="124" y2="155" stroke="#C8963E" strokeWidth="1" strokeDasharray="2,2"/>
          <line x1="16" y1="152" x2="16" y2="158" stroke="#C8963E" strokeWidth="1"/>
          <line x1="124" y1="152" x2="124" y2="158" stroke="#C8963E" strokeWidth="1"/>
          <text x="13" y="149" textAnchor="end" fontSize="7" fill="#C8963E" fontFamily="sans-serif">Hip</text>
          {hip && <text x="127" y="159" fontSize="7.5" fill="#1C2B4A" fontFamily="sans-serif" fontWeight="600">{hip}"</text>}

          {/* ── Zone highlight overlay (step-wizard mode) ── */}
          {highlightZone && <ZoneHighlight zone={highlightZone} />}

          {/* ── Garment-specific callout annotations ── */}
          {callouts.map(f => {
            const c = BODY_CALLOUTS[f];
            const textX = c.anchor === "start" ? c.lx + 3 : c.lx - 3;
            return (
              <g key={f}>
                <circle cx={c.bx} cy={c.by} r="2.2" fill="#C8963E" opacity="0.9" />
                <line
                  x1={c.bx} y1={c.by}
                  x2={c.lx} y2={c.ly}
                  stroke="#C8963E" strokeWidth="0.8" strokeDasharray="3,2" opacity="0.75"
                />
                <text
                  x={textX}
                  y={c.ly + 3}
                  textAnchor={c.anchor}
                  fontSize="7"
                  fill="#C8963E"
                  fontFamily="sans-serif"
                >
                  {f}
                </text>
              </g>
            );
          })}
        </svg>

        {!hasAny && !showCallouts && (
          <div className="absolute inset-0 flex items-center justify-center">
            <p className="text-[9px] text-center text-muted-foreground/60 leading-tight px-2">
              Record<br/>measurements<br/>to see values
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Measurement Guide Panel ──────────────────────────────────────────────────

export function MeasurementGuidePanel({
  fields,
  garmentType,
  onStyleSelect,
  customerId,
  fullHeight = false,
}: {
  fields: string[];
  garmentType: string;
  onStyleSelect: (name: string) => void;
  customerId: number;
  fullHeight?: boolean;
}) {
  const qc = useQueryClient();
  const [activeStyle, setActiveStyle] = useState<string | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const quickUploadRef = useRef<HTMLInputElement>(null);

  const { data: designs } = useListCustomerDesigns(customerId);
  const { mutate: saveDesign } = useCreateCustomerDesign();
  const { uploadFile } = useUpload({
    onSuccess: ({ objectPath, metadata }) => {
      const title = metadata.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ");
      saveDesign(
        { customerId, data: { objectPath, title, tag: "Reference" } },
        {
          onSuccess: () => {
            qc.invalidateQueries({ queryKey: getListCustomerDesignsQueryKey(customerId) });
            setUploading(false);
          },
          onError: () => setUploading(false),
        }
      );
    },
    onError: () => setUploading(false),
  });

  const handleQuickUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setUploading(true);
    await uploadFile(file);
  }, [uploadFile]);

  const sizeRef = SIZE_REFS[garmentType];
  const styles = GARMENT_DESIGN_STYLES[garmentType] ?? [];

  const handleStyle = (name: string) => {
    setActiveStyle(name);
    onStyleSelect(name);
  };

  const heightClass = fullHeight ? "overflow-y-auto h-full" : "overflow-y-auto max-h-[520px]";

  return (
    <div className={`space-y-5 border-l border-border pl-5 pr-1 ${heightClass}`}>
      {lightboxSrc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
          onClick={() => setLightboxSrc(null)}
        >
          <div className="relative max-w-2xl max-h-[85vh] p-2">
            <img src={lightboxSrc} className="max-w-full max-h-full rounded-xl object-contain shadow-2xl" />
            <button
              className="absolute top-3 right-3 bg-black/60 text-white rounded-full p-1.5 hover:bg-black/80"
              onClick={(e) => { e.stopPropagation(); setLightboxSrc(null); }}
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Customer References */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <ImageIcon size={12} className="text-accent" />
            <h3 className="text-xs font-semibold text-foreground uppercase tracking-wide">
              Customer References
            </h3>
          </div>
          <button
            onClick={() => quickUploadRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-1 text-[10px] text-accent hover:text-accent/80 disabled:opacity-50 font-medium"
          >
            {uploading ? <Loader2 size={11} className="animate-spin" /> : <Upload size={11} />}
            {uploading ? "Saving…" : "Add"}
          </button>
        </div>
        <input ref={quickUploadRef} type="file" accept="image/*" className="hidden" onChange={handleQuickUpload} />

        {!designs || designs.length === 0 ? (
          <button
            onClick={() => quickUploadRef.current?.click()}
            disabled={uploading}
            className="w-full flex flex-col items-center justify-center gap-1.5 py-4 rounded-lg border-2 border-dashed border-border/60 text-muted-foreground hover:border-accent/40 hover:text-accent transition-colors"
          >
            <Upload size={16} className="opacity-50" />
            <span className="text-[10px]">Upload a reference image</span>
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-1.5">
            {designs.slice(0, 6).map(d => (
              <button
                key={d.id}
                onClick={() => setLightboxSrc(`/api/storage/objects/${d.objectPath}`)}
                className="relative group rounded-lg overflow-hidden border border-border/60 bg-muted aspect-square hover:border-accent/50 transition-colors"
              >
                <img
                  src={`/api/storage/objects/${d.objectPath}`}
                  alt={d.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  loading="lazy"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-1.5 py-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <p className="text-[9px] text-white truncate leading-tight">{d.title}</p>
                </div>
              </button>
            ))}
            {designs.length > 6 && (
              <div className="rounded-lg border border-border/60 bg-muted aspect-square flex items-center justify-center">
                <span className="text-[10px] text-muted-foreground">+{designs.length - 6} more</span>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="border-t border-border" />

      {/* Design styles */}
      {styles.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            <Shirt size={13} className="text-accent" />
            <h3 className="text-xs font-semibold text-foreground uppercase tracking-wide">Design Styles</h3>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {styles.map(style => {
              const isActive = activeStyle === style.name;
              return (
                <button
                  key={style.name}
                  onClick={() => handleStyle(style.name)}
                  className={`rounded-lg border p-1.5 text-left transition-all hover:shadow-sm ${
                    isActive
                      ? "border-accent bg-accent/8 shadow-sm"
                      : "border-border/60 bg-muted/40 hover:border-accent/40"
                  }`}
                >
                  <svg
                    viewBox={style.viewBox}
                    className="w-full h-[44px]"
                    fill="none"
                    stroke={isActive ? "hsl(var(--accent))" : "hsl(var(--foreground))"}
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={isActive ? 1 : 0.65}
                  >
                    {style.paths.map((d, i) => (
                      <path key={i} d={d} />
                    ))}
                  </svg>
                  <p className={`text-[10px] font-medium mt-0.5 leading-tight ${isActive ? "text-accent" : "text-foreground"}`}>
                    {style.name}
                  </p>
                  <span className={`text-[9px] ${isActive ? "text-accent/70" : "text-muted-foreground"}`}>
                    {style.tag}
                  </span>
                </button>
              );
            })}
          </div>
          {activeStyle && (
            <p className="text-[10px] text-accent bg-accent/8 border border-accent/20 rounded px-2 py-1">
              ✓ {activeStyle} added to notes
            </p>
          )}
        </div>
      )}

      <div className="border-t border-border" />

      {/* Measurement guide */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          <BookOpen size={13} className="text-accent" />
          <h3 className="text-xs font-semibold text-foreground uppercase tracking-wide">Measurement Guide</h3>
        </div>
        <div className="space-y-2">
          {fields.map(f => {
            const guide = MEASUREMENT_GUIDES[f];
            return (
              <div key={f} className="p-2 rounded-lg bg-muted/60 border border-border/50">
                <p className="text-[11px] font-semibold text-foreground mb-0.5">📐 {f}</p>
                <p className="text-[10px] text-muted-foreground leading-relaxed">
                  {guide?.tip ?? "Measure as appropriate for this garment."}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Standard size reference */}
      {sizeRef && (
        <>
          <div className="border-t border-border" />
          <div className="space-y-2">
            <p className="text-xs font-semibold text-foreground uppercase tracking-wide">Standard Sizes</p>
            <div className="overflow-hidden rounded-lg border border-border text-[10px]">
              <table className="w-full">
                <thead>
                  <tr className="bg-muted/80">
                    <th className="text-left px-2 py-1.5 text-muted-foreground font-medium">Size</th>
                    <th className="text-center px-1 py-1.5 text-muted-foreground font-medium">Chest</th>
                    <th className="text-center px-1 py-1.5 text-muted-foreground font-medium">Waist</th>
                    <th className="text-center px-1 py-1.5 text-muted-foreground font-medium">Hip</th>
                  </tr>
                </thead>
                <tbody>
                  {sizeRef.map((row, i) => (
                    <tr key={row.size} className={i % 2 === 0 ? "bg-background" : "bg-muted/30"}>
                      <td className="px-2 py-1.5 font-semibold text-foreground">{row.size}</td>
                      <td className="px-1 py-1.5 text-center text-muted-foreground">{row.chest}</td>
                      <td className="px-1 py-1.5 text-center text-muted-foreground">{row.waist}</td>
                      <td className="px-1 py-1.5 text-center text-muted-foreground">{row.hip}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[9px] text-muted-foreground/70">All measurements in inches</p>
          </div>
        </>
      )}

      <div className="h-4" />
    </div>
  );
}
